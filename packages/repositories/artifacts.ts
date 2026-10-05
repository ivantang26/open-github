// Compiled against `wrangler types`, not hand-written guesses about the binding.
// This adapter is for the gated cloud spike; local execution does not use it.
export class ArtifactsRepositoryStore {
  constructor(private readonly binding: Artifacts) {}
  async createProjectRepository(name: string) {
    return this.binding.create(name, { setDefaultBranch: 'main', readOnly: false, description: 'ChangeMesh disposable smoke repository' });
  }
  async createAttemptFork(canonicalName: string, attemptName: string, baseOid: string) {
    if (canonicalName === attemptName) throw new Error('An attempt cannot use the canonical repository.');
    using canonical = await this.binding.get(canonicalName);
    const created = await canonical.fork(attemptName, { readOnly: false, defaultBranchOnly: false });
    // Fork readiness is asynchronous. The controller must retry pinned inspection before dispatch.
    return { name: created.name, remote: created.remote, token: created.token, requiredBaseOid: baseOid };
  }
  async inspectCommit(name: string, oid: string) {
    if (!/^[a-f0-9]{40}$/.test(oid)) throw new Error('An immutable commit OID is required.');
    using repository = await this.binding.get(name);
    const commit = await repository.readCommit(oid);
    if (!commit) throw new Error('Pinned base is not present yet.');
    return commit;
  }
  async readPinnedFile(name: string, oid: string, path: string) {
    if (!/^[a-f0-9]{40}$/.test(oid) || !path || path.startsWith('/') || path.includes('..') || /[\\:\x00-\x1f]/.test(path)) throw new Error('Unsafe pinned file reference.');
    using repository = await this.binding.get(name);
    return repository.readFile({ ref: oid, path });
  }
  async mintAttemptCapability(canonicalName: string, forkName: string) {
    if (canonicalName === forkName) throw new Error('Canonical write capability must never reach an attempt.');
    using repository = await this.binding.get(forkName);
    return repository.createToken('write', 600);
  }
  async deleteExpiredFork(canonicalName: string, forkName: string) {
    if (canonicalName === forkName) throw new Error('Refusing to delete canonical history.');
    return this.binding.delete(forkName);
  }
}
