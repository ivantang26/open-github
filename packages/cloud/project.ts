import { DurableObject } from 'cloudflare:workers';
import { MeshService } from '../coordinator/service';
import type { MeshState } from '../domain/types';
import { assertLease, DomainError } from '../domain/guards';
import { authorize, type GitGrant, type Membership, mintCapability, redacted } from '../domain/security';
import { OpenAIProvider } from '../runner/openai';
import type { P0Bindings } from './bindings';
import { CloudRuntime } from './runtime';

export class ProjectCoordinator extends DurableObject<P0Bindings> {
  private service?: Promise<MeshService>;
  async fetch(request: Request) {
    try {
      const packet = await request.json() as { member: Membership; command?: string; input?: unknown; key?: string; version?: number; name?: string; expectedOid?: string; attemptId?: string; generation?: number; operation?: 'heartbeat' | 'checkpoint' | 'candidate' };
      const route = new URL(request.url).pathname;
      let result: unknown;
      if (route === '/snapshot') result = await this.snapshot(packet.member);
      else if (route === '/provision') result = await this.provision(packet.member, packet.key!);
      else if (route === '/commands') result = await this.command(packet.member, packet.command!, packet.input, packet.key!, packet.version!);
      else if (route === '/files') result = await this.pinnedFile(packet.member, packet.name!, packet.expectedOid);
      else if (route === '/capability') result = { token: await this.capability(packet.member, packet.attemptId!) };
      else if (route === '/callback') result = { result: await this.callback(packet.attemptId!, packet.generation!, packet.operation!, packet.input, packet.key!) };
      else throw new DomainError('NOT_FOUND', 'Internal route not found.', 404);
      return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      return Response.json({ code: error instanceof DomainError ? error.code : 'PROJECT_OPERATION_FAILED', message: error instanceof DomainError ? error.message : 'Project operation failed; inspect retained state before retrying.', retryable: false }, { status: error instanceof DomainError ? error.status : 500 });
    }
  }
  private async load(create = false) {
    if (!create && !await this.ctx.storage.get('mesh') && !this.service) throw new DomainError('PROVISIONING_REQUIRED', 'Create the controlled RelayBoard template to start.', 503);
    if (!this.service) {
      const projectKey = `${this.env.WORKSPACE_ID}:relayboard`;
      const mode = this.env.EXECUTION_MODE || 'deterministic';
      const tokens = mode === 'live' ? Number(this.env.LIVE_TOKEN_LIMIT) : 256000;
      if (!Number.isSafeInteger(tokens) || tokens < 64000 || tokens > 1000000) throw new DomainError('BUDGET_CONFIGURATION', 'Configure an explicit LIVE_TOKEN_LIMIT between 64000 and 1000000 before live work.', 503);
      const provider = mode === 'live' ? new OpenAIProvider(this.env.OPENAI_API_KEY || '', this.env.OPENAI_MODEL || '') : undefined;
      const runtime = new CloudRuntime(this.env, this.ctx.storage, projectKey);
      this.service = new MeshService(projectKey, {
        runtime, provider, workspaceId: this.env.WORKSPACE_ID, projectId: 'relayboard', tokenLimit: tokens,
        persistence: { load: () => this.ctx.storage.get<MeshState>('mesh'), save: state => this.ctx.storage.put('mesh', state) },
        deferExecution: true, onPending: () => this.ctx.storage.setAlarm(Date.now() + 1000),
      }).init();
      this.service.catch(() => { this.service = undefined; });
    }
    return this.service;
  }
  async provision(member: Membership, key: string) {
    authorize(member, this.env.WORKSPACE_ID, 'relayboard', 'policy.provision');
    if (!/^[\w-]{8,100}$/.test(key)) throw new DomainError('INVALID_IDEMPOTENCY_KEY', 'A provisioning idempotency key is required.', 422);
    if (this.env.EXECUTION_ENABLED !== 'true') throw new DomainError('EXECUTION_DISABLED', 'Cloud execution has not been enabled by the operator.', 503);
    await this.ctx.storage.put('provisioning-request', { key, template: 'relayboard' });
    const service = await this.load(true); return service.snapshot();
  }
  async snapshot(member: Membership) {
    authorize(member, this.env.WORKSPACE_ID, 'relayboard');
    const data = await (await this.load()).snapshot();
    return { ...redacted(data, [this.env.OPENAI_API_KEY || '', this.env.CAPABILITY_SECRET]), role: member.role, readOnly: member.role === 'viewer' };
  }
  async command(member: Membership, command: string, input: unknown, key: string, version: number) {
    authorize(member, this.env.WORKSPACE_ID, 'relayboard', command);
    if (this.env.EXECUTION_ENABLED !== 'true' && ['run.start', 'task.retry', 'integration.build', 'integration.revert', 'weave.rehearse', 'integration.publish'].includes(command)) throw new DomainError('EXECUTION_DISABLED', 'Operator emergency stop is active.');
    const service = await this.load(); const result = await service.command(command, input, key, version, member.email);
    return { result, snapshot: await this.snapshot(member) };
  }
  async pinnedFile(member: Membership, name: string, expectedOid?: string) {
    authorize(member, this.env.WORKSPACE_ID, 'relayboard');
    if (!['src/export.ts', 'src/empty-state.ts', 'README.md', 'tickets.json'].includes(name)) throw new DomainError('NOT_FOUND', 'File not available.', 404);
    const service = await this.load(), oid = service.state.project.canonicalHead;
    if (expectedOid && expectedOid !== oid) throw new DomainError('CANDIDATE_STALE', 'Canonical head changed. Refresh the pinned file.');
    return { content: await service.store.readPinned(oid, name), path: name, oid };
  }
  async callback(attemptId: string, generation: number, operation: 'heartbeat' | 'checkpoint' | 'candidate', input: unknown, key: string) {
    if (this.env.EXECUTION_ENABLED !== 'true') throw new DomainError('EXECUTION_DISABLED', 'Attempt capability renewal is stopped.');
    const service = await this.load();
    if (!/^[\w-]{8,100}$/.test(key || '')) throw new DomainError('INVALID_IDEMPOTENCY_KEY', 'A callback idempotency key is required.', 422);
    return service.callback(attemptId, generation, operation, input, key);
  }
  async capability(member: Membership, attemptId: string) {
    authorize(member, this.env.WORKSPACE_ID, 'relayboard', 'task.capability');
    const service = await this.load(), attempt = service.state.attempts.find(a => a.id === attemptId);
    if (!attempt) throw new DomainError('NOT_FOUND', 'Attempt not found.', 404);
    assertLease(service.state, attempt, attempt.generation);
    return mintCapability(this.env.CAPABILITY_SECRET, { workspaceId: this.env.WORKSPACE_ID, projectId: 'relayboard', attemptId, generation: attempt.generation, operations: ['heartbeat', 'checkpoint', 'candidate'] });
  }
  async gitGrant(grantId: string): Promise<GitGrant | null> {
    if (!/^grant_[a-f0-9]{16}$/.test(grantId)) return null;
    const grant = await this.ctx.storage.get<GitGrant>(`grant:${grantId}`);
    if (!grant || grant.expiresAt <= Date.now()) return null;
    const state = await this.ctx.storage.get<MeshState>('mesh');
    const canonical = await this.ctx.storage.get<{ name: string }>('repo:canonical');
    if (grant.attemptId) {
      if (this.env.EXECUTION_ENABLED !== 'true' || !state) return null;
      const attempt = state.attempts.find(a => a.id === grant.attemptId);
      if (!attempt) return null;
      try { assertLease(state, attempt, grant.generation!); } catch { return null; }
      if (grant.scope === 'write' && canonical?.name === grant.repoName) return null;
    }
    if (grant.scope === 'write' && canonical?.name === grant.repoName) {
      if (grant.role === 'provisioner') { if (state || await this.ctx.storage.get('provisioning') !== 'creating') return null; }
      else if (grant.role !== 'publisher' || !state?.operations.some(o => o.id === grant.operationId && o.phase === 'publishing')) return null;
    }
    return grant;
  }
  async alarm() {
    try {
      const service = await this.load();
      if (this.env.EXECUTION_ENABLED === 'true') await service.tick();
      else for (const a of service.state.attempts.filter(a => a.state === 'running')) await service.command('attempt.cancel', { attemptId: a.id }, `emergency-${a.id}`, service.state.version, 'Operator emergency stop');
      if (service.state.attempts.some(a => a.state === 'running') || service.state.outbox.some(o => o.state === 'pending')) await this.ctx.storage.setAlarm(Date.now() + 15000);
    } catch { await this.ctx.storage.setAlarm(Date.now() + 30000); } // Persisted authority survives a transient controller failure.
  }
}
