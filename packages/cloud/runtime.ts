import { assertPath, digest, DomainError, id, now, oidSchema } from '../domain/guards';
import type { Evidence, MeshState, TaskKind } from '../domain/types';
import type { GitGrant } from '../domain/security';
import type { RepositoryRuntime } from '../runner/protocol';
import type { P0Bindings } from './bindings';
import { protectedHarness } from './fixture.generated';
import { executionInput, observe, describeProfile, validationCases } from '../validation/profile';
import { relayboard } from '../projects/catalog';
import type { ProjectProfile } from '../projects/profile';
import { loadMeshState } from './persistence';

type Repo = { name: string; remote: string; platformId: string; status: 'creating' | 'ready'; lastOid?: string };
const gitOptions = ['-c', 'core.hooksPath=/dev/null', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'user.name=ChangeMesh', '-c', 'user.email=agent@changemesh.invalid', '-c', 'http.followRedirects=false'];
export class CloudRuntime implements RepositoryRuntime {
  isolated = true; canonical = 'canonical'; root: string;
  private validationTail: Promise<unknown> = Promise.resolve();
  constructor(private env: P0Bindings, private storage: DurableObjectStorage, public projectKey: string, public profile: ProjectProfile = relayboard) { this.root = projectKey; }
  location(logicalId: string) { if (!/^(att|int|val|pub)_[a-f0-9]{16}$/.test(logicalId)) throw new DomainError('INVALID_ID', 'Unsafe execution identifier.', 422); return logicalId; }
  private sandbox(logicalId: string) { return this.env.EXECUTION.getByName(`${digest(this.projectKey).slice(0, 20)}-${logicalId}`); }
  private async repo(logicalId = 'canonical') { const r = await this.storage.get<Repo>(`repo:${logicalId}`); if (!r?.remote) throw new DomainError('REPOSITORY_UNAVAILABLE', 'Repository provisioning is incomplete.', 503); return r; }
  private async create(logicalId: string, from?: string) {
    const name = `cm-${digest(this.projectKey).slice(0, 16)}-${logicalId.replaceAll('_', '-')}`;
    let metadata: ArtifactsRepoInfo | undefined;
    try { using existing = await this.env.ARTIFACTS.get(name); metadata = await existing.info(); } catch { /* A persisted generated name makes creation retryable. */ }
    if (!metadata) {
      await this.storage.put(`repo:${logicalId}`, { name, status: 'creating' });
      let created: ArtifactsCreateRepoResult;
      if (from) { using parent = await this.env.ARTIFACTS.get(from); created = await parent.fork(name, { readOnly: false, defaultBranchOnly: false }); }
      else created = await this.env.ARTIFACTS.create(name, { setDefaultBranch: 'main', readOnly: false });
      // Do not expose the initial capability or retain it in coordinator state.
      await this.storage.put(`initial-token:${logicalId}`, created.token);
      for (let tries = 0; tries < 12; tries++) {
        try { using handle = await this.env.ARTIFACTS.get(name); metadata = await handle.info(); break; } catch { await new Promise(r => setTimeout(r, 1500)); }
      }
      if (!metadata) throw new DomainError('FORK_NOT_READY', 'Repository creation remains pending; retry against the same generated identity.', 503);
    }
    const initialToken = await this.storage.get<string>(`initial-token:${logicalId}`);
    if (initialToken) { using handle = await this.env.ARTIFACTS.get(name); await handle.revokeToken(initialToken); await this.storage.delete(`initial-token:${logicalId}`); }
    const result: Repo = { name: metadata.name, remote: metadata.remote, platformId: metadata.id, status: 'ready' };
    const remote = new URL(result.remote);
    if (remote.protocol !== 'https:' || !remote.hostname.endsWith('.artifacts.cloudflare.net') || remote.username || remote.password) throw new Error('Unexpected Artifacts remote.');
    await this.storage.put(`repo:${logicalId}`, result); return result;
  }
  private async connect(logicalId: string, repository: Repo, scope: 'read' | 'write', role: GitGrant['role']) {
    const state = await loadMeshState(this.storage);
    const attempt = role === 'attempt' ? state?.attempts.find(a => a.id === logicalId) : undefined;
    const operation = role === 'publisher' ? state?.operations.find(o => o.phase === 'publishing' && o.newOid === repository.lastOid) : undefined;
    const grantId = id('grant');
    const grant: GitGrant = { remote: repository.remote, repoName: repository.name, scope, role, expiresAt: Date.now() + 60000,
      ...(attempt ? { attemptId: attempt.id, generation: attempt.generation } : {}), ...(operation ? { operationId: operation.id } : {}) };
    if (role === 'attempt' && !attempt) throw new Error('Attempt authority is missing.');
    if (role === 'publisher' && !operation) throw new Error('Publication reservation is missing.');
    await this.storage.put(`grant:${grantId}`, grant);
    await this.sandbox(logicalId).grant(this.projectKey, grantId, repository.remote);
    return grantId;
  }
  async init() {
    let canonical: Repo;
    try { canonical = await this.repo(); } catch { canonical = await this.create('canonical'); }
    try { return await this.head(); } catch { /* Reconcile an interrupted initial seed by checking remote first. */ }
    await this.storage.put('provisioning', 'creating');
    const logicalId = 'provision'; const sandbox = this.sandbox(logicalId);
    await sandbox.setup(this.projectKey, logicalId, 'provisioner');
    await sandbox.exec(['rm', '-rf', '/workspace'], '/'); await sandbox.exec(['mkdir', '-p', '/workspace'], '/');
    await this.git(logicalId, 'init', '-b', 'main'); await this.write(logicalId, this.profile.files);
    const head = await this.commit(logicalId, `Initialize ${this.profile.name} controlled template`);
    const grant = await this.connect(logicalId, canonical, 'write', 'provisioner');
    try { await this.git(logicalId, 'push', canonical.remote, `${head}:refs/heads/main`); }
    finally { await this.storage.delete(`grant:${grant}`); await sandbox.stop(); }
    await this.storage.put('provisioning', 'ready'); return this.head();
  }
  async head() { const repo = await this.repo(); using handle = await this.env.ARTIFACTS.get(repo.name); const commits = await handle.log({ ref: 'refs/heads/main', limit: 1 }); if (!commits.length) throw new Error('No canonical head yet.'); return commits[0].hash; }
  async fork(logicalId: string, baseOid: string) {
    this.location(logicalId); oidSchema.parse(baseOid);
    const canonical = await this.repo();
    const repository = await this.create(logicalId, canonical.name);
    let ready = false;
    for (let count = 0; count < 12; count++) { try { using repo = await this.env.ARTIFACTS.get(repository.name); if (await repo.readCommit(baseOid)) { ready = true; break; } } catch { /* bounded asynchronous readiness */ } await new Promise(r => setTimeout(r, 1500)); }
    if (!ready) throw new DomainError('FORK_NOT_READY', 'The pinned base is unavailable in the attempt fork.', 503);
    const role = logicalId.startsWith('att_') ? 'attempt' : 'builder'; const sandbox = this.sandbox(logicalId);
    await sandbox.setup(this.projectKey, logicalId, role);
    const grant = await this.connect(logicalId, repository, 'read', role);
    try {
      await sandbox.exec(['rm', '-rf', '/workspace'], '/');
      await this.git(logicalId, 'clone', '--no-checkout', repository.remote, '/workspace');
      await this.git(logicalId, 'checkout', '--detach', baseOid); await this.git(logicalId, 'remote', 'remove', 'origin');
    } finally { await this.storage.delete(`grant:${grant}`); }
    return logicalId;
  }
  async git(folder: string, ...args: string[]) {
    const cwd = args[0] === 'clone' ? '/' : '/workspace';
    const result = await this.sandbox(folder).exec(['git', ...gitOptions, ...args], cwd);
    if (result.exitCode !== 0) throw new DomainError('GIT_FAILED', 'Controlled Git operation failed; no credential-bearing output is returned.', 422);
    return result.stdout.trim();
  }
  async write(folder: string, files: Record<string, string>) { for (const [file, content] of Object.entries(files)) { assertPath(file); await this.sandbox(folder).write(file, content); } }
  async read(folder: string, file: string) { assertPath(file); return this.sandbox(folder).read(file); }
  async commit(folder: string, message: string) { await this.git(folder, 'add', '--all'); await this.git(folder, 'commit', '--allow-empty', '-m', message); return this.git(folder, 'rev-parse', 'HEAD'); }
  async inspect(folder: string, base: string, head: string) {
    oidSchema.parse(base); oidSchema.parse(head); await this.git(folder, 'merge-base', '--is-ancestor', base, head);
    const modes = await this.git(folder, 'ls-tree', '-r', head);
    if (modes.split('\n').some(l => /^(120000|160000)/.test(l))) throw new DomainError('SCOPE_VIOLATION', 'Symlinks and submodules are not supported.');
    return { paths: (await this.git(folder, 'diff', '--name-only', '--no-renames', base, head)).split('\n').filter(Boolean), diff: await this.git(folder, 'diff', '--no-ext-diff', '--no-textconv', '--no-color', base, head, '--') };
  }
  async retain(folder: string, oid: string) {
    const repository = await this.repo(folder), role = folder.startsWith('att_') ? 'attempt' : 'builder';
    using handle = await this.env.ARTIFACTS.get(repository.name); const old = (await handle.log({ ref: 'main', limit: 1 }))[0]?.hash || '';
    const grant = await this.connect(folder, repository, 'write', role);
    try { await this.git(folder, 'push', `--force-with-lease=refs/heads/main:${old}`, repository.remote, `${oid}:refs/heads/main`); repository.lastOid = oid; await this.storage.put(`repo:${folder}`, repository); }
    finally { await this.storage.delete(`grant:${grant}`); }
  }
  async fetchCandidate(folder: string, attemptId: string, head: string) {
    oidSchema.parse(head); const repo = await this.repo(attemptId);
    const role = folder.startsWith('att_') ? 'attempt' : 'builder';
    const grant = await this.connect(folder, repo, 'read', role);
    try { await this.git(folder, 'fetch', '--no-tags', repo.remote, head); }
    finally { await this.storage.delete(`grant:${grant}`); }
  }
  async publish(folder: string, expected: string, next: string) {
    oidSchema.parse(expected); oidSchema.parse(next);
    const publisher = id('pub'), sandbox = this.sandbox(publisher), canonical = await this.repo(), source = await this.repo(folder);
    await sandbox.setup(this.projectKey, publisher, 'publisher');
    // A separate trusted publisher never runs repository code or model tools.
    const fetchGrant = await this.connect(publisher, source, 'read', 'builder');
    try { await sandbox.exec(['rm', '-rf', '/workspace'], '/'); await this.git(publisher, 'clone', '--no-checkout', source.remote, '/workspace'); await this.git(publisher, 'merge-base', '--is-ancestor', expected, next); }
    finally { await this.storage.delete(`grant:${fetchGrant}`); }
    const writeGrant = await this.connect(publisher, { ...canonical, lastOid: next }, 'write', 'publisher');
    try {
      const actual = await this.head(); if (actual === next) return actual;
      if (actual !== expected) throw new DomainError('CANDIDATE_STALE', 'Canonical head changed before guarded publication.');
      await this.git(publisher, 'push', `--force-with-lease=refs/heads/main:${expected}`, canonical.remote, `${next}:refs/heads/main`);
      if (await this.storage.get(`verification:lose-response:${folder}`) === 'armed') {
        await this.storage.put(`verification:lose-response:${folder}`, 'triggered');
        throw new DomainError('INJECTED_PUBLICATION_LOSS', 'Controlled fault: Git push succeeded but its response was withheld.');
      }
      return this.head();
    } finally { await this.storage.delete(`grant:${writeGrant}`); await sandbox.stop(); }
  }
  async readPinned(oid: string, name: string) { oidSchema.parse(oid); assertPath(name); const repo = await this.repo(); using handle = await this.env.ARTIFACTS.get(repo.name); const file = await handle.readFile({ ref: oid, path: name }); if (!file || file.size > 2_000_000) throw new DomainError('NOT_FOUND', 'Pinned file unavailable.', 404); return file.text(); }
  async evidencePayload(evidenceId: string) { if (!/^ev_[a-f0-9]{16}$/.test(evidenceId)) throw new Error('Invalid evidence ID.'); const obj = await this.env.EVIDENCE.get(`${digest(this.projectKey)}/${evidenceId}.json`); if (!obj) throw new Error('Evidence missing.'); return obj.text(); }
  async injectPublicationResponseLoss(integrationId: string) {
    this.location(integrationId);
    if (!integrationId.startsWith('int_')) throw new Error('An integration identity is required.');
    await this.storage.put(`verification:lose-response:${integrationId}`, 'armed');
  }
  async profileDigest() { return digest(protectedHarness + describeProfile(this.profile)); }
  async validate(folder: string, oid: string, kinds: TaskKind[]): Promise<Evidence> {
    const job = this.validationTail.then(() => this.validateJob(folder, oid, kinds)); this.validationTail = job.catch(() => {}); return job;
  }
  private async validateJob(folder: string, oid: string, kinds: TaskKind[]): Promise<Evidence> {
    const repository = await this.repo(folder); const logicalId = id('val'), sandbox = this.sandbox(logicalId);
    await sandbox.setup(this.projectKey, logicalId, 'validator');
    const grant = await this.connect(logicalId, repository, 'read', 'validator');
    const startedAt = now();
    try {
      await sandbox.exec(['rm', '-rf', '/workspace'], '/'); await this.git(logicalId, 'clone', '--no-checkout', repository.remote, '/workspace'); await this.git(logicalId, 'checkout', '--detach', oid);
    } finally { await this.storage.delete(`grant:${grant}`); } // Revoke all egress BEFORE repository execution.
    try {
      const actualHarness = await sandbox.exec(['node', '-e', "process.stdout.write(require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('/opt/changemesh/harness.mjs')).digest('hex'))"]);
      if (actualHarness.stdout !== digest(protectedHarness)) throw new DomainError('PROFILE_MISMATCH', 'Validation image harness differs from the configured profile.');
      await sandbox.exec(['chmod', '-R', 'a-w', '/workspace']);
      const imageIdentity = await sandbox.imageIdentity(), imageDigest = imageIdentity?.match(/sha256:[a-f0-9]{64}/)?.[0];
      if (!imageDigest) throw new DomainError('PROFILE_MISMATCH', 'Validation requires an observed, digest-pinned container image.');
      const cases = validationCases(kinds, id('input'), this.profile), profileDescriptor = describeProfile(this.profile);
      const result = await sandbox.exec(['node', '--permission', '--experimental-vm-modules', '--allow-fs-read=/workspace', '--allow-fs-read=/opt/changemesh', '/opt/changemesh/harness.mjs', '/workspace', JSON.stringify(executionInput(cases))], '/workspace', true);
      const checks = observe(cases, result.stdout);
      const payload = JSON.stringify({ checks, stdout: result.stdout, exitCode: result.exitCode, oid, cases, profile: profileDescriptor, imageDigest });
      const evidence: Evidence = { id: id('ev'), candidateOid: oid, profileDigest: await this.profileDigest(), payloadDigest: digest(payload), checks, exitCode: result.exitCode === 0 && checks.every(c => c.passed) ? 0 : 1, startedAt, finishedAt: now(), imageDigest, dependencyLockDigest: digest('no lockfile: dependency-free project profile'), runtime: 'Cloudflare isolated validation container / Node 24 / denied egress / unprivileged read-only execution', command: 'node --permission --experimental-vm-modules /opt/changemesh/harness.mjs <exact-commit> <observation-inputs>' };
      evidence.logRef = `${digest(this.projectKey)}/${evidence.id}.json`;
      await this.env.EVIDENCE.put(`${digest(this.projectKey)}/${evidence.id}.json`, payload, { httpMetadata: { contentType: 'application/json' } });
      if (digest(await this.evidencePayload(evidence.id)) !== evidence.payloadDigest) throw new Error('Retained evidence digest mismatch.');
      return evidence;
    } finally { await sandbox.stop(); }
  }
  async release(logicalId: string) { await this.sandbox(logicalId).stop(); }
  async cleanup() {
    const state = await loadMeshState(this.storage);
    if (state?.attempts.some(a => a.state === 'running') || state?.operations.some(o => o.phase === 'publishing')) throw new DomainError('ACTIVE_RESOURCES', 'Stop active execution and reconcile publication before cleanup.');
    const grants = await this.storage.list<GitGrant>({ prefix: 'grant:' }); for (const key of grants.keys()) await this.storage.delete(key);
    const repos = await this.storage.list<Repo>({ prefix: 'repo:' });
    for (const [key, repo] of repos) {
      const logicalId = key.slice(5); if (logicalId === 'canonical') continue;
      await this.sandbox(logicalId).stop();
      // Preserve any fork needed by a candidate or checkpoint; cleanup never erases provenance.
      if (state?.candidates.some(c => c.attemptId === logicalId) || state?.attempts.some(a => a.id === logicalId && a.checkpoint) || state?.integrations.some(i => i.id === logicalId)) continue;
      await this.env.ARTIFACTS.delete(repo.name); await this.storage.delete(key);
    }
  }
}
