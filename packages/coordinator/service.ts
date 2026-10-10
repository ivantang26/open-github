import { z } from 'zod';
import { assertGraph, assertLease, assertPath, assertReviewable, assertScope, contractSchema, digest, DomainError, id, now, requireValue, reviewTuple, taskSchema } from '../domain/guards';
import type { Attempt, Candidate, Contract, Integration, MeshState, Snapshot, TaskKind } from '../domain/types';
import { relayboard } from '../projects/catalog';
import { limits, profileView, type ProjectProfile } from '../projects/profile';
import type { AgentProvider, RepositoryRuntime, StatePersistence } from '../runner/protocol';
import { runLive } from '../runner/live';
import { availableCandidates, weaveStaleness } from '../domain/collaboration';
import { signalInputSchema, weaveInputSchema } from '../domain/collaboration-schemas';

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export class MeshService {
  state!: MeshState;
  store!: RepositoryRuntime;
  private persistence!: StatePersistence;
  private queue: Promise<unknown> = Promise.resolve();
  private executing = new Set<string>();
  private aborts = new Map<string, AbortController>();
  private stopped = false;
  constructor(public root: string, public options: { delay?: number; readOnly?: boolean; authRequired?: boolean;
    runtime?: RepositoryRuntime; persistence?: StatePersistence; provider?: AgentProvider; deferExecution?: boolean;
    workspaceId?: string; projectId?: string; tokenLimit?: number; onPending?: () => Promise<void>;
    profile?: ProjectProfile; verificationEnabled?: boolean;
  } = {}) {}
  get profile() { return this.options.profile || this.store?.profile || relayboard; }
  async init() {
    this.persistence = this.options.persistence || new (await import('./persistence')).FilePersistence(this.root);
    this.store = this.options.runtime || new (await import('../repositories/local-runtime')).LocalRuntime(this.root, this.options.profile);
    const saved = await this.persistence.load(), view = profileView(this.profile);
    if (saved?.project.profile && saved.project.profile.digest !== view.digest) throw new DomainError('PROFILE_CHANGED', 'This project was created with a different profile. Create a new project rather than silently changing retained instructions.');
    const head = await this.store.init();
    this.state = saved || this.seed(head);
    this.state.project.profile = view;
    this.state.providerCalls ||= [];
    if (this.state.schemaVersion !== 1) throw new Error('Unsupported state schema');
    this.state.policies ||= [structuredClone(this.state.policy)];
    this.state.confirmedTasks ||= [];
    this.state.signals ||= []; this.state.weaves ||= [];
    this.state.budget ||= { tokenLimit: this.options.tokenLimit ?? 256000, tokensSpent: 0, reservedTokens: 0 };
    if (this.options.tokenLimit !== undefined) this.state.budget.tokenLimit = Math.min(this.state.budget.tokenLimit, this.options.tokenLimit);
    if (this.options.workspaceId) this.state.workspaceId = this.options.workspaceId;
    if (this.options.projectId) this.state.project.id = this.options.projectId;
    // Cloud restarts retain unexpired leases; alarms fence them at expiration.
    for (const attempt of this.state.attempts.filter(a => a.state === 'running' && (!this.options.deferExecution || a.leaseExpiresAt <= Date.now()))) {
      attempt.state = 'expired'; attempt.completedAt = now(); attempt.leaseExpiresAt = 0;
      requireValue(this.state.tasks.find(t => t.id === attempt.taskId)).state = 'canceled';
      this.event('attempt.expired', attempt.id, 'Controller restarted. The old lease is fenced; resume from its checkpoint.', 'warning');
    }
    this.state.outbox.forEach(o => { if (this.state.attempts.find(a => a.id === o.attemptId)?.state !== 'running') o.state = 'done'; });
    this.state.budget.reservedTokens = this.state.attempts.filter(a => a.state === 'running').reduce((n, a) => n + (a.reservedTokens || 0), 0);
    await this.reconcile();
    await this.refreshHead();
    await this.save();
    return this;
  }
  private seed(head: string): MeshState {
    const contract: Contract = { ...structuredClone(this.profile.contract), id: `contract_${this.options.projectId || this.profile.id}`, revision: 1, digest: '', createdAt: now() };
    contract.digest = digest(contract);
    const defs = profileView(this.profile).tasks;
    return { schemaVersion: 1, version: 1, workspaceId: 'workspace_local',
      project: { id: this.options.projectId || this.profile.id, name: this.profile.name, description: this.profile.description, canonicalHead: head, targetRef: 'refs/heads/main', profile: profileView(this.profile) },
      contracts: [contract], tasks: defs.map((d, i) => ({ ...structuredClone(d), id: `task_${i + 1}`, dependencies: [], state: 'queued', attemptIds: [], contractRevision: 1 })),
      attempts: [], candidates: [], integrations: [], operations: [], receipts: [], providerCalls: [], events: [{ id: id('evt'), sequence: 1, type: 'project.created', entityId: this.options.projectId || this.profile.id, message: `${this.profile.name} is ready. ${defs.length} tasks, one shared intent.`, occurredAt: now(), tone: 'success' }],
      policy: { revision: 1, concurrency: 3, maxTurns: 40, maxRuntimeSeconds: 600, paused: false, publicationEnabled: true }, idempotency: {}, outbox: [] };
  }
  private async save() { await this.persistence.save(this.state); }
  private event(type: string, entityId: string, message: string, tone: 'info' | 'success' | 'warning' = 'info') {
    this.state.events.push({ id: id('evt'), sequence: (this.state.events.at(-1)?.sequence || 0) + 1, type, entityId, message, occurredAt: now(), tone });
  }
  private lock<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.queue.then(fn, fn); this.queue = result.catch(() => undefined); return result;
  }
  private async transition(fn: () => void | Promise<void>) {
    return this.lock(async () => { await fn(); this.state.version++; await this.save(); });
  }
  async snapshot(): Promise<Snapshot> {
    return this.lock(async () => {
      if (await this.refreshHead()) { this.state.version++; await this.save(); }
      const { idempotency: _keys, outbox: _jobs, ...state } = structuredClone(this.state);
      return { ...state, mode: this.options.provider ? 'live' : 'deterministic', environment: this.store.isolated ? 'cloud' : 'local', readOnly: !!this.options.readOnly, authRequired: !!this.options.authRequired, reviewDigests: Object.fromEntries(state.integrations.map(i => [i.id, reviewTuple(i)])) };
    });
  }
  private async refreshHead() {
    const head = await this.store.head();
    if (this.state.project.canonicalHead === head) return false;
    this.state.project.canonicalHead = head; this.state.confirmedTasks = [];
    this.state.integrations.forEach(i => { if (['ready', 'approved'].includes(i.status) && i.expectedHead !== head) i.status = 'stale'; });
    this.event('canonical.advanced', this.state.project.id, `Canonical main is now ${head.slice(0, 7)}. Older review tuples cannot be published.`);
    return true;
  }
  async command(command: string, input: unknown, key: string, expectedVersion: number, actor = 'Local operator') {
    return this.lock(async () => {
      if (this.options.readOnly) throw new DomainError('FORBIDDEN', 'This demonstration is read-only.', 403);
      if (!/^[\w-]{8,100}$/.test(key)) throw new DomainError('INVALID_IDEMPOTENCY_KEY', 'A unique idempotency key is required.', 400);
      const fingerprint = digest({ command, input });
      const previous = this.state.idempotency[key];
      if (previous) {
        if (previous.digest !== fingerprint) throw new DomainError('IDEMPOTENCY_CONFLICT', 'This key was already used for a different command.');
        return structuredClone(previous.result);
      }
      await this.refreshHead();
      // Revocation targets an immutable attempt ID, so unrelated concurrent progress
      // must not prevent interruption. Planning/review/publication still require a fresh version.
      if (expectedVersion !== this.state.version && command !== 'attempt.cancel') throw new DomainError('STALE_VERSION', 'The project changed. Refresh and review the latest state.');
      let result: unknown;
      try { result = await this.execute(command, input, actor); }
      catch (error) { await this.save(); throw error; }
      this.state.version++;
      this.state.idempotency[key] = { digest: fingerprint, result: result ?? null };
      await this.save();
      if (this.options.deferExecution) await this.options.onPending?.(); else this.drain();
      return result;
    });
  }
  private async execute(command: string, input: unknown, actor: string): Promise<unknown> {
    switch (command) {
      case 'coordination.post': return this.postSignal(input, actor);
      case 'weave.create': {
        const parsed = weaveInputSchema.parse(input);
        if (this.state.weaves!.length >= 20) throw new DomainError('WEAVE_LIMIT', 'This workspace retains up to twenty rehearsal recipes.', 422);
        const available = availableCandidates(this.state);
        if (new Set(parsed.candidateIds).size !== parsed.candidateIds.length || parsed.candidateIds.some(cid => !available.some(c => c.id === cid))) throw new DomainError('CANDIDATE_STALE', 'Select distinct current, unintegrated candidates.');
        const candidates = parsed.candidateIds.map(cid => requireValue(available.find(c => c.id === cid)));
        if (new Set(candidates.map(c => c.contractRevision)).size !== 1) throw new DomainError('CONTRACT_INCOMPATIBILITY', 'A weave cannot silently combine different contract revisions.');
        const kinds = candidates.map(c => this.state.tasks.find(t => t.id === c.taskId)!.kind);
        if (parsed.resolution !== 'none' && (!this.profile.fixtureResolution || !this.profile.fixtureResolution.requires.every(k => kinds.includes(k)))) throw new DomainError('INVALID_RESOLUTION', 'The profile fixture resolver requires all of its contributing intentions.', 422);
        const recipe = { candidateIds: parsed.candidateIds, heads: Object.fromEntries(candidates.map(c => [c.id, c.headOid])), expectedHead: this.state.project.canonicalHead, contractRevision: candidates[0].contractRevision, policyRevision: this.state.policy.revision, profileDigest: await this.store.profileDigest(), resolution: parsed.resolution };
        const weave = { ...recipe, id: id('weave'), name: parsed.name, recipeDigest: digest(recipe), createdAt: now(), createdBy: actor, trialIds: [] };
        this.state.weaves!.push(weave);
        this.event('weave.created', weave.id, `Saved “${weave.name}”: ${candidates.length} immutable fragments. Main has not moved.`);
        return weave.id;
      }
      case 'weave.rehearse': {
        const { weaveId } = z.object({ weaveId: z.string() }).strict().parse(input);
        const weave = requireValue(this.state.weaves!.find(w => w.id === weaveId));
        const stale = weaveStaleness(this.state, weave);
        if (stale || weave.profileDigest !== await this.store.profileDigest()) throw new DomainError('WEAVE_STALE', `${stale || 'The validation profile changed'}. Save a new recipe before rehearsing.`);
        if (this.state.attempts.some(a => a.state === 'running')) throw new DomainError('EXECUTION_ACTIVE', 'Save the recipe now; rehearse after active attempts finish or are interrupted.');
        if (weave.trialIds.length >= 5) throw new DomainError('WEAVE_LIMIT', 'This recipe has reached its five-rehearsal limit.', 422);
        const integrationId = await this.buildIntegration(weave.candidateIds, weave.resolution !== 'none');
        const integration = requireValue(this.state.integrations.find(i => i.id === integrationId));
        integration.weaveId = weave.id; integration.weaveDigest = weave.recipeDigest; weave.trialIds.push(integrationId);
        this.event('weave.rehearsed', weave.id, `“${weave.name}” produced a ${integration.status} trial. Rehearsal is not approval or publication.`);
        return integrationId;
      }
      case 'contract.save': {
        const parsed = contractSchema.parse(input);
        if (new Set(parsed.criteria.map(c => c.id)).size !== parsed.criteria.length) throw new DomainError('INVALID_CRITERIA', 'Criterion identifiers must be unique.', 422);
        parsed.allowedPaths.forEach(assertPath);
        if (parsed.allowedPaths.some(p => parsed.forbiddenPaths.some(f => p === f || (f.endsWith('/') && p.startsWith(f))))) throw new DomainError('SCOPE_VIOLATION', 'Allowed and forbidden scope contradict each other.', 422);
        const contract = { ...parsed, id: this.state.contracts[0].id, revision: this.state.contracts.length + 1, digest: digest(parsed), createdAt: now() };
        this.state.contracts.push(contract);
        // Existing attempts and tasks retain their exact revision. New tasks use this revision.
        this.event('contract.revised', contract.id, `Contract revision ${contract.revision} saved for future tasks. Existing task instructions are unchanged.`);
        return contract;
      }
      case 'task.create': {
        const parsed = taskSchema.parse(input);
        if (this.state.tasks.length >= limits.tasks) throw new DomainError('TASK_LIMIT', `This project supports at most ${limits.tasks} retained tasks.`, 422);
        const definition = requireValue(this.profile.tasks.find(t => t.kind === parsed.kind), 'Task kind is not in the reviewed project profile.');
        const contract = requireValue(this.state.contracts.at(-1));
        if (parsed.criteria.some(c => !contract.criteria.some(r => r.id === c))) throw new DomainError('INVALID_CRITERIA', 'Select criteria from the current contract.', 422);
        assertScope(definition.paths, contract);
        const task = { ...parsed, id: id('task'), paths: [...definition.paths], state: 'queued' as const, attemptIds: [], contractRevision: contract.revision };
        assertGraph([...this.state.tasks, task]);
        this.state.tasks.push(task); this.event('task.created', task.id, `Task added: ${task.title}`); return task;
      }
      case 'run.start': {
        const { baseOid, contractRevision, policyRevision } = z.object({ baseOid: z.string(), contractRevision: z.number(), policyRevision: z.number() }).strict().parse(input);
        if (baseOid !== this.state.project.canonicalHead || contractRevision !== this.state.contracts.at(-1)?.revision || policyRevision !== this.state.policy.revision) throw new DomainError('STALE_VERSION', 'Preflight changed. Review and confirm it again.');
        if (this.state.policy.paused) throw new DomainError('DISPATCH_PAUSED', 'Resume dispatch before starting a run.');
        if (this.options.provider && !this.store.isolated) throw new DomainError('ISOLATION_REQUIRED', 'Live agents require an isolated execution runtime.');
        const queued = this.state.tasks.filter(t => t.state === 'queued' && t.dependencies.every(d => this.state.tasks.some(u => u.id === d && u.state === 'integrated')));
        if (!queued.length) throw new DomainError('NO_READY_TASKS', 'No queued task has all dependencies integrated.');
        const capacity = this.state.policy.concurrency - this.state.attempts.filter(a => a.state === 'running').length;
        if (capacity <= 0) throw new DomainError('CAPACITY_EXCEEDED', 'All execution slots are reserved.');
        const selected = queued.slice(0, capacity);
        // Validate the entire reservation before mutating any task.
        for (const task of selected) assertScope(task.paths, requireValue(this.state.contracts.find(c => c.revision === task.contractRevision)));
        const reserve = this.options.provider ? (this.state.policy.maxTokensPerAttempt ?? 64000) : 0;
        if (this.state.budget!.tokensSpent + this.state.budget!.reservedTokens + reserve * selected.length > this.state.budget!.tokenLimit) throw new DomainError('BUDGET_EXCEEDED', 'The project cannot fund the requested in-flight token reservations.');
        this.state.confirmedTasks = this.state.tasks.filter(t => t.state === 'queued').map(t => t.id);
        const attempts = selected.map(task => this.claim(task.id));
        this.event('run.started', this.state.project.id, `${attempts.length} ${this.options.provider ? 'live model' : 'deterministic'} attempts dispatched into separate Git repositories.`);
        return attempts.map(a => a.id);
      }
      case 'attempt.cancel': {
        const { attemptId } = z.object({ attemptId: z.string() }).strict().parse(input);
        const a = requireValue(this.state.attempts.find(a => a.id === attemptId));
        if (a.state !== 'running') throw new DomainError('INVALID_STATE', 'This attempt is not running.');
        // An owner may revoke a timed-out attempt even when the worker itself has lost authority.
        a.state = 'canceled'; a.leaseExpiresAt = 0; a.completedAt = now();
        this.aborts.get(a.id)?.abort(new DomainError('CANCELED', 'Attempt canceled by owner.'));
        requireValue(this.state.tasks.find(t => t.id === a.taskId)).state = 'canceled';
        this.event('attempt.canceled', a.id, 'Lease revoked. The isolated worker can no longer submit results.', 'warning'); return a.id;
      }
      case 'task.retry': {
        const { taskId } = z.object({ taskId: z.string() }).strict().parse(input);
        const task = requireValue(this.state.tasks.find(t => t.id === taskId));
        if (!['canceled', 'failed'].includes(task.state)) throw new DomainError('INVALID_STATE', 'Only interrupted or failed tasks can be resumed.');
        if (task.attemptIds.length >= 5) throw new DomainError('BUDGET_EXCEEDED', 'The local fixture is limited to five attempts per task.');
        task.state = 'queued'; this.event('task.resumed', task.id, 'Task queued for a new generation. Its checkpoint will be handed off.'); return task.id;
      }
      case 'contract.supersede': {
        const { revision, attemptIds, reason } = z.object({ revision: z.number().int().positive(), attemptIds: z.array(z.string()).min(1).max(limits.tasks), reason: z.string().trim().min(3).max(1000) }).strict().parse(input);
        const nextContract = requireValue(this.state.contracts.find(c => c.revision === revision));
        const attempts = attemptIds.map(aid => requireValue(this.state.attempts.find(a => a.id === aid)));
        if (attempts.some(a => this.state.tasks.find(t => t.id === a.taskId)?.state === 'integrated')) throw new DomainError('INVALID_STATE', 'Integrated work must be changed through a new contract or revert.');
        if (attempts.some(a => this.state.tasks.find(t => t.id === a.taskId)!.criteria.some(cid => !nextContract.criteria.some(c => c.id === cid)))) throw new DomainError('CONTRACT_INCOMPATIBILITY', 'Selected tasks reference removed criteria. Cancel them and create explicitly remapped tasks.');
        for (const a of attempts) {
          a.state = 'superseded'; a.leaseExpiresAt = 0; a.completedAt = now(); this.aborts.get(a.id)?.abort();
          const task = requireValue(this.state.tasks.find(t => t.id === a.taskId)); task.state = 'canceled'; task.contractRevision = revision;
          for (const i of this.state.integrations.filter(i => i.candidateIds.some(cid => this.state.candidates.some(c => c.id === cid && c.attemptId === a.id)))) { if (i.status !== 'published') { i.superseded = true; i.status = 'stale'; } }
          this.event('attempt.superseded', a.id, `Superseded by contract r${revision}: ${reason}`, 'warning');
        }
        this.state.confirmedTasks = []; return attemptIds;
      }
      case 'task.dependencies': {
        const { taskId, dependencies } = z.object({ taskId: z.string(), dependencies: z.array(z.string()).max(limits.tasks - 1) }).strict().parse(input);
        const task = requireValue(this.state.tasks.find(t => t.id === taskId));
        if (task.state !== 'queued' || task.attemptIds.length) throw new DomainError('INVALID_STATE', 'Only undispatched tasks can change dependency edges.');
        assertGraph(this.state.tasks.map(t => t.id === taskId ? { ...t, dependencies } : t)); task.dependencies = dependencies; this.state.confirmedTasks = [];
        this.event('task.dependencies', taskId, 'Task dependency graph updated. Preflight must be confirmed again.'); return taskId;
      }
      case 'integration.revert': {
        const { receiptId, reason } = z.object({ receiptId: z.string(), reason: z.string().min(3).max(1500) }).strict().parse(input);
        const receipt = requireValue(this.state.receipts.find(r => r.id === receiptId));
        if (this.state.attempts.some(a => a.state === 'running')) throw new DomainError('EXECUTION_ACTIVE', 'Wait for active attempts before preparing a revert.');
        const integration: Integration = { id: id('int'), candidateIds: [], expectedHead: this.state.project.canonicalHead, contractRevision: receipt.contractRevision, policyRevision: this.state.policy.revision, kind: 'revert', revertsOid: receipt.publishedOid, reason, status: 'ready', diff: '', conflicts: [], createdAt: now() };
        const folder = await this.store.fork(integration.id, integration.expectedHead);
        // Revert the full published tree change, not only the last cherry-picked task commit.
        await this.store.git(folder, 'restore', `--source=${receipt.expectedHead}`, '--', ...Object.keys(this.profile.files));
        if (integration.expectedHead !== receipt.publishedOid) throw new DomainError('CANDIDATE_STALE', 'This bounded revert requires the selected receipt to be the current head; otherwise request a manual resolution.');
        integration.headOid = await this.store.commit(folder, `Revert integration ${receipt.publishedOid}: ${reason}`);
        await this.store.retain?.(folder, integration.headOid);
        integration.diff = (await this.store.inspect(folder, integration.expectedHead, integration.headOid)).diff;
        integration.evidence = await this.store.validate(folder, integration.headOid, []);
        integration.status = integration.evidence.exitCode === 0 ? 'ready' : 'failed'; this.state.integrations.push(integration);
        this.event('integration.revert', integration.id, 'A new revert commit is ready for review. No history was deleted; external effects are not reversed.'); return integration.id;
      }
      case 'project.cleanup': { await this.store.cleanup?.(); this.event('cleanup.complete', this.state.project.id, 'Idle execution stopped and unreferenced cloud resources cleaned. Provenance repositories retained.'); return true; }
      case 'publication.reconcile': { await this.reconcile(); return this.state.operations; }
      case 'verification.arm': {
        if (!this.options.verificationEnabled || !this.store.injectPublicationResponseLoss) throw new DomainError('VERIFICATION_DISABLED', 'Fault injection is disabled for this deployment.', 403);
        const { integrationId } = z.object({ integrationId: z.string() }).strict().parse(input);
        const integration = requireValue(this.state.integrations.find(i => i.id === integrationId));
        assertReviewable(this.state, integration);
        await this.store.injectPublicationResponseLoss(integrationId);
        this.event('verification.armed', integrationId, 'Operator armed one lost-response fault after the real Git publication. This is a controlled recovery test.', 'warning');
        return integrationId;
      }
      case 'integration.build': {
        if (this.state.attempts.some(a => a.state === 'running')) throw new DomainError('EXECUTION_ACTIVE', 'Finish or interrupt active attempts before running the bounded integration builder.');
        const { candidateIds, resolve, resolutions } = z.object({ candidateIds: z.array(z.string()).min(1).max(limits.selectedCandidates), resolve: z.boolean().default(false), resolutions: z.record(z.string().max(100000)).default({}) }).strict().parse(input);
        if (resolve && Object.keys(resolutions).length) throw new DomainError('INVALID_RESOLUTION', 'Choose a fixture resolver OR explicit replacement files, not both.', 422);
        return this.buildIntegration(candidateIds, resolve, resolutions, actor);
      }
      case 'review.decide': {
        const data = z.object({ integrationId: z.string(), decision: z.enum(['approve', 'reject', 'request-changes']), tupleDigest: z.string(), reason: z.string().max(1500).default('') }).strict().parse(input);
        const integration = requireValue(this.state.integrations.find(i => i.id === data.integrationId));
        if (!['ready', 'approved', 'failed', 'conflict'].includes(integration.status)) throw new DomainError('INVALID_STATE', 'This review is no longer open.');
        if (reviewTuple(integration) !== data.tupleDigest) throw new DomainError('CANDIDATE_STALE', 'The reviewed code or evidence changed.');
        if (data.decision === 'approve') {
          assertReviewable(this.state, integration); await this.checkEvidence(integration);
          integration.approval = { id: id('approval'), actor, tupleDigest: reviewTuple(integration), createdAt: now() };
          integration.status = 'approved'; this.event('review.approved', integration.id, `${actor} approved exact commit ${integration.headOid!.slice(0, 7)}.`, 'success');
        } else {
          if (!data.reason.trim()) throw new DomainError('REASON_REQUIRED', 'Explain what should change.', 422);
          integration.status = 'rejected'; integration.reason = data.reason; integration.approval = undefined;
          this.event('review.rejected', integration.id, `Review ${data.decision}: ${data.reason}`, 'warning');
        }
        return integration.id;
      }
      case 'integration.publish': {
        const { integrationId } = z.object({ integrationId: z.string() }).strict().parse(input);
        return this.publish(integrationId);
      }
      case 'policy.save': {
        const parsed = z.object({ concurrency: z.number().int().min(1).max(limits.concurrency), paused: z.boolean(), publicationEnabled: z.boolean() }).strict().parse(input);
        this.state.policy = { ...this.state.policy, ...parsed, revision: this.state.policy.revision + 1 };
        this.state.policies!.push(structuredClone(this.state.policy)); this.state.confirmedTasks = [];
        this.state.integrations.forEach(i => { if (['ready', 'approved'].includes(i.status)) i.status = 'stale'; });
        this.event('policy.updated', this.state.project.id, `Policy revision ${this.state.policy.revision} saved. ${parsed.paused ? 'New dispatch is paused.' : 'Dispatch is enabled.'}`); return this.state.policy;
      }
      default: throw new DomainError('NOT_FOUND', 'Unknown command.', 404);
    }
  }
  private postSignal(input: unknown, actor: string, attempt?: Attempt) {
    const parsed = signalInputSchema.parse(input);
    const contract = requireValue(this.state.contracts.find(c => c.revision === (attempt?.contractRevision || this.state.contracts.at(-1)!.revision)));
    assertScope([parsed.path], contract);
    if (attempt && !attempt.contextBundle?.task.paths.includes(parsed.path)) throw new DomainError('SCOPE_VIOLATION', 'Coordinate only on the pinned task surface.', 422);
    const baseOid = attempt?.baseOid || this.state.project.canonicalHead;
    if (parsed.replyTo) {
      const parent = requireValue(this.state.signals!.find(s => s.id === parsed.replyTo));
      if (parent.path !== parsed.path || parent.contractRevision !== contract.revision || parent.baseOid !== baseOid) throw new DomainError('CONTEXT_MISMATCH', 'Replies must share the surface, base and contract of the original signal.');
    }
    const duplicate = this.state.signals!.find(s => s.actor === actor && s.attemptId === attempt?.id && s.path === parsed.path && s.kind === parsed.kind && s.message === parsed.message && s.replyTo === parsed.replyTo && s.contractRevision === contract.revision && s.baseOid === baseOid);
    if (duplicate) return duplicate.id;
    if (this.state.signals!.length >= 200 || (attempt && this.state.signals!.filter(s => s.attemptId === attempt.id).length >= 12)) throw new DomainError('SIGNAL_LIMIT', 'Coordination message limit reached; retain the existing history.', 422);
    const signal = { ...parsed, id: id('signal'), sequence: (this.state.signals!.at(-1)?.sequence || 0) + 1, actor, attemptId: attempt?.id, taskId: attempt?.taskId, contractRevision: contract.revision, baseOid, createdAt: now() };
    this.state.signals!.push(signal);
    this.event('coordination.posted', signal.id, `${actor} shared ${parsed.kind} on ${parsed.path}. This is reference data, not a contract amendment.`);
    return signal.id;
  }
  async signalAttempt(attemptId: string, generation: number, input: unknown) {
    return this.lock(async () => {
      if (this.options.readOnly) throw new DomainError('FORBIDDEN', 'Read-only workspace.', 403);
      const a = requireValue(this.state.attempts.find(a => a.id === attemptId)); assertLease(this.state, a, generation);
      const result = this.postSignal(input, a.adapter === 'deterministic-v1' ? 'Deterministic worker' : 'Live worker', a);
      this.state.version++; await this.save(); return result;
    });
  }
  async readSignals(attemptId: string, generation: number, after = 0) {
    return this.lock(async () => {
      z.number().int().nonnegative().parse(after);
      const a = requireValue(this.state.attempts.find(a => a.id === attemptId)); assertLease(this.state, a, generation);
      const eligible = this.state.signals!.filter(s => s.sequence > after && s.attemptId !== a.id && s.contractRevision === a.contractRevision && s.baseOid === a.baseOid && a.contextBundle?.task.paths.includes(s.path) && (!s.attemptId || !['superseded', 'expired', 'canceled', 'failed'].includes(this.state.attempts.find(peer => peer.id === s.attemptId)?.state || 'expired')));
      const signals = eligible.slice(0, 6), seen = new Set(a.seenSignalIds || []);
      signals.forEach(s => seen.add(s.id));
      if (seen.size !== (a.seenSignalIds || []).length) {
        a.seenSignalIds = [...seen]; this.state.version++;
        this.event('coordination.retrieved', a.id, `Worker retrieved ${signals.length} advisory signals. Retrieval is not agreement or test evidence.`); await this.save();
      }
      return { untrustedSignals: structuredClone(signals), nextCursor: signals.at(-1)?.sequence || after, hasMore: eligible.length > signals.length };
    });
  }
  private claim(taskId: string): Attempt {
    const task = requireValue(this.state.tasks.find(t => t.id === taskId));
    const previous = this.state.attempts.find(a => a.id === task.attemptIds.at(-1));
    const contextBundle = structuredClone({ contract: requireValue(this.state.contracts.find(c => c.revision === task.contractRevision)), task, baseOid: this.state.project.canonicalHead, policy: this.state.policy, checkpoint: previous?.checkpoint || null, files: Object.keys(this.profile.files), profileId: this.profile.id });
    const attempt: Attempt = { id: id('att'), taskId, generation: (previous?.generation || 0) + 1, state: 'running',
      baseOid: this.state.project.canonicalHead, forkId: '', contractRevision: task.contractRevision,
      contextDigest: digest(contextBundle), contextBundle,
      adapter: this.options.provider ? 'openai-json-v1' : 'deterministic-v1', provider: this.options.provider?.config,
      reservedTokens: this.options.provider ? (this.state.policy.maxTokensPerAttempt ?? 64000) : 0,
      inputTokens: 0, outputTokens: 0, stage: 'Preparing isolated repository', turns: 0, startedAt: now(), leaseExpiresAt: Date.now() + 90000,
      resumedFrom: previous?.checkpoint ? previous.id : undefined, checkpoint: previous?.checkpoint ? structuredClone(previous.checkpoint) : undefined };
    attempt.forkId = attempt.id;
    this.state.budget!.reservedTokens += attempt.reservedTokens || 0;
    task.attemptIds.push(attempt.id); task.state = 'running'; this.state.attempts.push(attempt);
    this.state.outbox.push({ id: id('job'), attemptId: attempt.id, state: 'pending' });
    return attempt;
  }
  private drain() {
    if (this.stopped) return;
    for (const job of this.state.outbox.filter(o => o.state === 'pending')) {
      if (this.executing.has(job.attemptId)) continue;
      this.executing.add(job.attemptId);
      void this.runAttempt(job.attemptId).finally(() => this.executing.delete(job.attemptId));
    }
  }
  private async runAttempt(attemptId: string) {
    const attempt = structuredClone(requireValue(this.state.attempts.find(a => a.id === attemptId)));
    const task = requireValue(this.state.tasks.find(t => t.id === attempt.taskId));
    const controller = new AbortController(); this.aborts.set(attemptId, controller);
    const deadline = setTimeout(() => controller.abort(new DomainError('BUDGET_EXCEEDED', 'Wall-clock limit reached.')), (attempt.contextBundle?.policy.maxRuntimeSeconds || 600) * 1000);
    const heartbeat = setInterval(() => { if (!controller.signal.aborted) void this.heartbeat(attemptId, attempt.generation).catch(() => controller.abort()); }, 15000);
    const update = async (stage: string, action?: () => void, consumeTurn = true) => this.transition(() => {
      const current = requireValue(this.state.attempts.find(a => a.id === attempt.id));
      assertLease(this.state, current, attempt.generation);
      const pinnedPolicy = current.contextBundle?.policy || this.state.policy;
      if (Date.now() - Date.parse(current.startedAt) > pinnedPolicy.maxRuntimeSeconds * 1000 || (consumeTurn && current.turns >= Math.min(task.budgetTurns, pinnedPolicy.maxTurns))) throw new DomainError('BUDGET_EXCEEDED', 'The attempt reached its execution budget.');
      current.stage = stage; current.leaseExpiresAt = Date.now() + 90000; if (consumeTurn) current.turns++; action?.();
      this.event('attempt.progress', current.id, `${task.title}: ${stage.toLowerCase()}.`);
    });
    try {
      await this.transition(() => {
        assertLease(this.state, requireValue(this.state.attempts.find(a => a.id === attemptId)), attempt.generation);
        requireValue(this.state.outbox.find(o => o.attemptId === attemptId)).state = 'running';
      });
      const folder = await this.store.fork(attempt.id, attempt.baseOid);
      await update('Reading pinned contract and source', () => {
        if (!this.options.provider && this.state.signals!.length < 200) {
          const definition = requireValue(this.profile.tasks.find(t => t.kind === task.kind));
          this.postSignal({ path: task.paths[0], kind: 'intent', message: definition.intent }, 'Deterministic worker', attempt);
        }
      }, !this.options.provider);
      if (!this.options.provider) await pause(this.options.delay ?? 2400);
      if (attempt.checkpoint && attempt.resumedFrom) {
        await this.store.fetchCandidate(folder, attempt.resumedFrom, attempt.checkpoint.currentOid);
        // Preserve a recoverable snapshot only when it descends from the selected base.
        await this.store.git(folder, 'merge-base', '--is-ancestor', attempt.baseOid, attempt.checkpoint.currentOid);
        await this.store.git(folder, 'checkout', '--detach', attempt.checkpoint.currentOid);
      }
      if (this.options.provider) {
        await runLive(this.options.provider, this.store, attempt, folder, {
          signal: controller.signal, progress: stage => update(stage, undefined, false),
          recordCall: call => this.transition(() => {
            const existing = this.state.providerCalls!.find(c => c.id === call.id);
            if (existing) Object.assign(existing, call); else this.state.providerCalls!.push(call);
          }),
          coordinate: input => this.signalAttempt(attemptId, attempt.generation, input),
          readSignals: after => this.readSignals(attemptId, attempt.generation, after),
          charge: (input, output, phase) => this.transition(() => {
            const current = requireValue(this.state.attempts.find(a => a.id === attemptId)); assertLease(this.state, current, attempt.generation);
            if (phase === 'reserve') current.turns++;
            current.estimatedRequests = Math.max(0, (current.estimatedRequests || 0) + (phase === 'reserve' ? 1 : -1));
            current.inputTokens = (current.inputTokens || 0) + input; current.outputTokens = (current.outputTokens || 0) + output;
            this.state.budget!.tokensSpent += input + output;
            if (this.state.budget!.tokensSpent > this.state.budget!.tokenLimit) this.state.policy.paused = true;
          }),
          checkpoint: (oid, actions, nextActions, evidence) => this.transition(() => {
            const current = requireValue(this.state.attempts.find(a => a.id === attemptId)); assertLease(this.state, current, attempt.generation);
            current.checkpoint = { id: id('cp'), currentOid: oid, actions, nextActions, unresolved: evidence?.exitCode === 0 ? ['Combined integration still requires independent checks.'] : ['Required behavior remains unverified.'], observedChecks: evidence ? [evidence.id] : [], createdAt: now() };
          }),
        });
      } else { await update('Applying bounded fixture patch'); await this.store.write(folder, requireValue(this.profile.tasks.find(t => t.kind === task.kind)).patch); }
      const headOid = await this.store.commit(folder, `${task.title} [${this.options.provider ? 'live agent' : 'deterministic fixture'}]`);
      await this.store.retain?.(folder, headOid);
      await update('Checkpoint saved; inspecting observed changes', () => {
        const current = requireValue(this.state.attempts.find(a => a.id === attemptId));
        current.headOid = headOid;
        current.checkpoint = { id: id('cp'), currentOid: headOid, actions: this.options.provider ? [...(current.checkpoint?.actions || []), 'Committed the bounded live result; integration evidence is still required.'] : ['Read the pinned contract and relevant source.', 'Applied the versioned deterministic patch.', 'Created a local commit in the separate fork.'],
          observedChecks: current.checkpoint?.observedChecks || [], unresolved: ['Protected integration checks have not run.'], nextActions: ['Independently inspect the diff.', 'Run protected checks against the integrated commit.'], createdAt: now() };
      }, !this.options.provider);
      if (!this.options.provider) await pause(this.options.delay ?? 2400);
      const observed = await this.store.inspect(folder, attempt.baseOid, headOid);
      assertScope(observed.paths, { allowedPaths: attempt.contextBundle!.task.paths, forbiddenPaths: attempt.contextBundle!.contract.forbiddenPaths });
      await this.transition(() => {
        const current = requireValue(this.state.attempts.find(a => a.id === attemptId));
        assertLease(this.state, current, attempt.generation);
        const candidate: Candidate = { id: id('cand'), attemptId, taskId: task.id, baseOid: attempt.baseOid, headOid, ...observed, contractRevision: attempt.contractRevision, createdAt: now() };
        current.state = 'submitted'; current.stage = 'Candidate admitted'; current.completedAt = now(); current.leaseExpiresAt = 0;
        this.state.candidates.push(candidate); task.state = 'review';
        this.event('candidate.admitted', candidate.id, `${task.title}: candidate ${headOid.slice(0, 7)} is ready for review.`, 'success');
        const overlap = this.state.candidates.filter(c => c.id !== candidate.id && c.paths.some(p => candidate.paths.includes(p)));
        if (overlap.length) this.event('scope.overlap', candidate.id, `Observed scope overlap in ${candidate.paths.join(', ')}. A merge trial is required.`, 'warning');
      });
    } catch (error) {
      await this.transition(() => {
        const current = requireValue(this.state.attempts.find(a => a.id === attemptId));
        if (current.state === 'running') {
          current.state = 'failed'; current.error = error instanceof DomainError ? error.message : 'Repository or execution infrastructure failed. Inspect the coordinator before retrying.';
          current.errorCode = error instanceof DomainError ? error.code : 'INFRASTRUCTURE_FAILURE';
          current.leaseExpiresAt = 0; current.completedAt = now(); task.state = 'failed';
          this.event('attempt.failed', attemptId, current.error, 'warning');
        }
      });
    } finally {
      clearTimeout(deadline); clearInterval(heartbeat); this.aborts.delete(attemptId);
      let terminated = true;
      try { await this.store.release?.(attemptId); } catch { terminated = false; }
      await this.transition(() => {
        const current = requireValue(this.state.attempts.find(a => a.id === attemptId)); current.terminationConfirmed = terminated;
        if (!terminated) this.event('cleanup.required', attemptId, 'Lease revoked, but sandbox termination could not be confirmed. Operator cleanup is required.', 'warning');
        this.state.budget!.reservedTokens = Math.max(0, this.state.budget!.reservedTokens - (current.reservedTokens || 0)); current.reservedTokens = 0;
        requireValue(this.state.outbox.find(o => o.attemptId === attemptId)).state = 'done'; this.scheduleEligible();
      });
      if (!this.options.deferExecution) this.drain();
    }
  }
  private async buildIntegration(candidateIds: string[], resolve: boolean, resolutions: Record<string, string> = {}, actor = 'Fixture resolver') {
    if (new Set(candidateIds).size !== candidateIds.length) throw new DomainError('INVALID_SELECTION', 'Select each candidate only once.', 422);
    const candidates = candidateIds.map(cid => requireValue(this.state.candidates.find(c => c.id === cid)));
    if (candidates.some(c => this.state.attempts.find(a => a.id === c.attemptId)?.state === 'superseded')) throw new DomainError('CANDIDATE_STALE', 'A superseded candidate cannot inherit a newer contract.');
    if (new Set(candidates.map(c => c.taskId)).size !== candidates.length) throw new DomainError('INVALID_SELECTION', 'Choose only one attempt per task.', 422);
    if (new Set(candidates.map(c => c.contractRevision)).size !== 1) throw new DomainError('CONTRACT_INCOMPATIBILITY', 'Candidates have different contract revisions. Do not silently combine their intentions.');
    const integration: Integration = { id: id('int'), candidateIds, expectedHead: this.state.project.canonicalHead,
      contractRevision: candidates[0].contractRevision, policyRevision: this.state.policy.revision,
      status: 'ready', diff: '', conflicts: [], createdAt: now(), resolution: resolve ? `Explicit versioned fixture: ${this.profile.fixtureResolution?.label}` : Object.keys(resolutions).length ? `Explicit replacement files supplied by ${actor}.` : undefined };
    const folder = await this.store.fork(integration.id, integration.expectedHead);
    const kinds = candidates.map(c => requireValue(this.state.tasks.find(t => t.id === c.taskId)).kind);
    if (resolve && (!this.profile.fixtureResolution || !this.profile.fixtureResolution.requires.every(k => kinds.includes(k)))) throw new DomainError('INVALID_RESOLUTION', 'The fixture resolver requires all of its contributing intentions.', 422);
    const replacements = resolve ? this.profile.fixtureResolution!.files : resolutions;
    assertScope(Object.keys(replacements), requireValue(this.state.contracts.find(c => c.revision === integration.contractRevision)));
    const used = new Set<string>();
    for (const candidate of candidates) {
      await this.store.fetchCandidate(folder, candidate.attemptId, candidate.headOid);
      // An attempt may contain several edits/checkpoints. Integrate its complete tree delta,
      // never only the last (possibly empty) checkpoint commit.
      const tree = await this.store.git(folder, 'rev-parse', `${candidate.headOid}^{tree}`);
      const delta = await this.store.git(folder, 'commit-tree', tree, '-p', candidate.baseOid, '-m', `Candidate ${candidate.id}\nSource attempt head: ${candidate.headOid}`);
      try { await this.store.git(folder, 'cherry-pick', delta); }
      catch {
        const conflicts = (await this.store.git(folder, 'diff', '--name-only', '--diff-filter=U')).split('\n').filter(Boolean);
        if (!conflicts.length) throw new DomainError('INTEGRATION_FAILED', 'This candidate cannot be applied to the selected base. It may already be integrated.');
        if (conflicts.every(p => Object.hasOwn(replacements, p))) {
          integration.resolutionAttempt ||= { id: id('resolution'), adapter: resolve ? 'fixture-resolver-v1' : 'owner-resolution-v1', actor, filesDigest: digest(replacements), contextDigest: digest({ candidateIds, contractRevision: integration.contractRevision, policyRevision: integration.policyRevision, baseOid: integration.expectedHead, replacements }), candidateIds: [...candidateIds], allowedPaths: Object.keys(replacements), startedAt: now() };
          conflicts.forEach(p => used.add(p));
          await this.store.write(folder, Object.fromEntries(conflicts.map(p => [p, replacements[p]])));
          await this.store.git(folder, 'add', '--', ...conflicts); await this.store.git(folder, 'cherry-pick', '--continue');
        } else {
          integration.status = 'conflict'; integration.conflicts = conflicts;
          integration.conflictFiles = Object.fromEntries(await Promise.all(conflicts.map(async p => [p, await this.store.read(folder, p)])));
          integration.diff = await this.store.git(folder, 'diff', '--no-ext-diff', '--no-color');
          this.state.integrations.push(integration);
          this.event('integration.conflict', integration.id, `Textual conflict in ${conflicts.join(', ')}. Original candidates are preserved.`, 'warning');
          return integration.id;
        }
      }
    }
    if (!resolve && Object.keys(resolutions).some(p => !used.has(p))) throw new DomainError('INVALID_RESOLUTION', 'Explicit replacement files must correspond to observed textual conflicts.', 422);
    integration.headOid = await this.store.git(folder, 'rev-parse', 'HEAD');
    if (integration.resolutionAttempt) { integration.resolutionAttempt.headOid = integration.headOid; integration.resolutionAttempt.completedAt = now(); }
    await this.store.retain?.(folder, integration.headOid);
    const observed = await this.store.inspect(folder, integration.expectedHead, integration.headOid);
    assertScope(observed.paths, requireValue(this.state.contracts.find(c => c.revision === integration.contractRevision)));
    integration.diff = observed.diff;
    const requiredKinds = [...new Set([...kinds, ...this.state.tasks.filter(t => t.state === 'integrated').map(t => t.kind)])];
    integration.evidence = await this.store.validate(folder, integration.headOid, requiredKinds);
    integration.status = integration.evidence.exitCode === 0 ? 'ready' : 'failed';
    this.state.integrations.push(integration);
    this.event('integration.validated', integration.id, `${integration.evidence.checks.filter(c => c.passed).length}/${integration.evidence.checks.length} protected checks passed on ${integration.headOid.slice(0, 7)}. Human approval is still required.`, integration.status === 'ready' ? 'success' : 'warning');
    return integration.id;
  }
  private async checkEvidence(integration: Integration) {
    const evidence = requireValue(integration.evidence);
    let payload: string;
    try { payload = await this.store.evidencePayload(evidence.id); }
    catch { throw new DomainError('EVIDENCE_INCOMPLETE', 'The retained evidence payload is missing. Revalidate.'); }
    if (digest(payload) !== evidence.payloadDigest || evidence.profileDigest !== await this.store.profileDigest()) throw new DomainError('EVIDENCE_INCOMPLETE', 'The evidence payload or protected validation profile changed.');
  }
  private async publish(integrationId: string) {
    const integration = requireValue(this.state.integrations.find(i => i.id === integrationId));
    if (integration.status === 'published') return requireValue(this.state.receipts.find(r => r.integrationId === integrationId)).id;
    if (!this.state.policy.publicationEnabled) throw new DomainError('PUBLICATION_DISABLED', 'Publication is disabled by project policy.');
    if (integration.status !== 'approved' || !integration.approval) throw new DomainError('APPROVAL_REQUIRED', 'Explicit approval of this exact candidate is required.');
    assertReviewable(this.state, integration); await this.checkEvidence(integration);
    if (integration.approval.tupleDigest !== reviewTuple(integration)) throw new DomainError('CANDIDATE_STALE', 'The approval no longer matches the review tuple.');
    const operation = { id: id('pub'), integrationId, expectedHead: integration.expectedHead, newOid: integration.headOid!, approval: structuredClone(integration.approval), phase: 'publishing' as const };
    this.state.operations.push(operation); integration.status = 'publishing';
    await this.save(); // Durable reservation precedes the external effect.
    try { await this.store.publish(this.store.location(integration.id), operation.expectedHead, operation.newOid); }
    catch (error) {
      if (error instanceof DomainError && error.code === 'INJECTED_PUBLICATION_LOSS') this.event('verification.response-lost', integration.id, 'Real Git advancement completed; a deliberately withheld publisher response is being reconciled.', 'warning');
      await this.reconcile();
      if (this.state.receipts.some(r => r.operationId === operation.id)) return this.state.receipts.find(r => r.operationId === operation.id)!.id;
      throw error;
    }
    await this.reconcile(); this.scheduleEligible();
    return requireValue(this.state.receipts.find(r => r.operationId === operation.id)).id;
  }
  async reconcile(allowRetry = true): Promise<void> {
    const head = await this.store.head();
    for (const operation of this.state.operations.filter(o => o.phase === 'publishing')) {
      const integration = requireValue(this.state.integrations.find(i => i.id === operation.integrationId));
      if (head === operation.newOid) {
        if (!this.state.receipts.some(r => r.operationId === operation.id)) {
          this.state.receipts.push({ id: id('receipt'), operationId: operation.id, integrationId: integration.id,
            candidateIds: [...integration.candidateIds], contractRevision: integration.contractRevision, policyRevision: integration.policyRevision,
            expectedHead: operation.expectedHead, publishedOid: operation.newOid, targetRef: this.state.project.targetRef,
            approval: structuredClone(operation.approval), evidence: structuredClone(requireValue(integration.evidence)), publishedAt: now() });
          this.event('publication.complete', integration.id, `${operation.newOid.slice(0, 7)} integrated into main. A durable receipt links intent, code, evidence, and approval.`, 'success');
        }
        operation.phase = 'complete'; integration.status = 'published';
        if (integration.kind === 'revert') {
          const original = this.state.receipts.find(r => r.publishedOid === integration.revertsOid);
          for (const cid of original?.candidateIds || []) { const candidate = this.state.candidates.find(c => c.id === cid); const task = this.state.tasks.find(t => t.id === candidate?.taskId); if (task) task.state = 'canceled'; }
        }
        integration.candidateIds.forEach(cid => { const candidate = requireValue(this.state.candidates.find(c => c.id === cid)); requireValue(this.state.tasks.find(t => t.id === candidate.taskId)).state = 'integrated'; });
      } else if (head === operation.expectedHead) {
        // Bounded retry: eventual/stale platform reads must not create an infinite publication loop.
        if (!allowRetry) throw new DomainError('PUBLICATION_PENDING', 'The remote head is not confirmed yet. Reconcile the reserved operation before retrying.', 503);
        await this.store.publish(this.store.location(integration.id), operation.expectedHead, operation.newOid);
        return this.reconcile(false);
      } else {
        operation.phase = 'conflict'; integration.status = 'stale';
        this.event('publication.stale', integration.id, 'Unexpected canonical head. Publication stopped without overwriting history.', 'warning');
      }
    }
    this.state.project.canonicalHead = await this.store.head();
    this.state.integrations.forEach(i => { if (['ready', 'approved'].includes(i.status) && i.expectedHead !== this.state.project.canonicalHead) i.status = 'stale'; });
  }
  private scheduleEligible() {
    if (this.stopped || this.state.policy.paused) return;
    const slots = this.state.policy.concurrency - this.state.attempts.filter(a => a.state === 'running').length;
    const tasks = this.state.tasks.filter(t => t.state === 'queued' && this.state.confirmedTasks?.includes(t.id) && t.dependencies.every(d => this.state.tasks.some(u => u.id === d && u.state === 'integrated'))).slice(0, slots);
    for (const task of tasks) {
      const reserve = this.options.provider ? (this.state.policy.maxTokensPerAttempt ?? 64000) : 0;
      if (this.state.budget!.tokensSpent + this.state.budget!.reservedTokens + reserve > this.state.budget!.tokenLimit) break;
      this.claim(task.id);
    }
  }
  async callback(attemptId: string, generation: number, operation: 'heartbeat' | 'checkpoint' | 'candidate', input: unknown, key?: string) {
    return this.lock(async () => {
      const fingerprint = digest({ attemptId, generation, operation, input });
      if (key) {
        if (!/^[\w-]{8,100}$/.test(key)) throw new DomainError('INVALID_IDEMPOTENCY_KEY', 'Invalid callback idempotency key.', 422);
        const previous = this.state.idempotency[key];
        if (previous) { if (previous.digest !== fingerprint) throw new DomainError('IDEMPOTENCY_CONFLICT', 'Callback key was used for another payload.'); return previous.result; }
      }
      const a = requireValue(this.state.attempts.find(a => a.id === attemptId)); assertLease(this.state, a, generation);
      if (operation === 'heartbeat') { z.object({}).strict().parse(input); a.leaseExpiresAt = Date.now() + 90000; }
      else if (operation === 'checkpoint') {
        const data = z.object({ currentOid: z.string().regex(/^[a-f0-9]{40}$/), actions: z.array(z.string().max(500)).max(12), unresolved: z.array(z.string().max(500)).max(12), nextActions: z.array(z.string().max(500)).max(12) }).strict().parse(input);
        await this.store.git(this.store.location(a.id), 'merge-base', '--is-ancestor', a.baseOid, data.currentOid); assertLease(this.state, a, generation);
        a.checkpoint = { ...data, id: id('cp'), observedChecks: [], createdAt: now() };
      } else {
        const data = z.object({ headOid: z.string().regex(/^[a-f0-9]{40}$/), baseOid: z.string(), contextDigest: z.string() }).strict().parse(input);
        if (data.baseOid !== a.baseOid || data.contextDigest !== a.contextDigest) throw new DomainError('CANDIDATE_STALE', 'Submitted context or base does not match the attempt.');
        const observed = await this.store.inspect(this.store.location(a.id), a.baseOid, data.headOid);
        assertScope(observed.paths, { allowedPaths: a.contextBundle!.task.paths, forbiddenPaths: a.contextBundle!.contract.forbiddenPaths }); assertLease(this.state, a, generation);
        this.state.candidates.push({ id: id('cand'), attemptId, taskId: a.taskId, baseOid: a.baseOid, headOid: data.headOid, contractRevision: a.contractRevision, ...observed, createdAt: now() });
        a.state = 'submitted'; a.leaseExpiresAt = 0; a.completedAt = now(); requireValue(this.state.tasks.find(t => t.id === a.taskId)).state = 'review';
        this.aborts.get(a.id)?.abort();
      }
      const result = a.checkpoint?.id || a.id;
      if (key) this.state.idempotency[key] = { digest: fingerprint, result };
      this.state.version++; await this.save(); return result;
    });
  }
  async heartbeat(attemptId: string, generation: number) {
    await this.transition(() => { const a = requireValue(this.state.attempts.find(a => a.id === attemptId)); assertLease(this.state, a, generation); a.leaseExpiresAt = Date.now() + 90000; });
  }
  async tick() {
    await this.transition(() => {
      for (const a of this.state.attempts.filter(a => a.state === 'running' && (a.leaseExpiresAt <= Date.now() || Date.now() - Date.parse(a.startedAt) >= (a.contextBundle?.policy.maxRuntimeSeconds || this.state.policy.maxRuntimeSeconds) * 1000))) {
        a.state = 'expired'; a.completedAt = now(); this.aborts.get(a.id)?.abort();
        requireValue(this.state.tasks.find(t => t.id === a.taskId)).state = 'canceled';
        this.state.budget!.reservedTokens = Math.max(0, this.state.budget!.reservedTokens - (a.reservedTokens || 0)); a.reservedTokens = 0;
        this.event('attempt.expired', a.id, 'Lease expired; old callbacks are fenced.', 'warning');
      }
      this.scheduleEligible();
    });
    this.drain(); await this.waitForIdle();
  }
  async waitForIdle() { while (this.executing.size) await pause(20); await this.queue; }
  async stop() {
    this.stopped = true;
    if (this.state.attempts.some(a => a.state === 'running')) await this.transition(() => {
      for (const a of this.state.attempts.filter(a => a.state === 'running')) { a.state = 'canceled'; a.leaseExpiresAt = 0; a.completedAt = now(); requireValue(this.state.tasks.find(t => t.id === a.taskId)).state = 'canceled'; this.aborts.get(a.id)?.abort(); }
    });
    await this.waitForIdle();
  }
}
