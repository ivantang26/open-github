import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertPath, DomainError, oidSchema } from '../domain/guards';
import { relayboard } from '../projects/catalog';
import type { ProjectProfile } from '../projects/profile';

const exec = promisify(execFile);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export async function git(cwd: string, ...args: string[]): Promise<string> {
  const { stdout } = await exec('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'user.name=ChangeMesh', '-c', 'user.email=fixture@changemesh.local', ...args], {
    cwd, encoding: 'utf8', timeout: 30000, maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' },
    windowsHide: true,
  });
  return stdout.trim();
}
export class GitStore {
  canonical: string;
  constructor(public root: string, public profile: ProjectProfile = relayboard) { this.canonical = path.join(root, 'repositories', 'canonical.git'); }
  location(id: string) {
    if (!/^(att|int|val)_[a-f0-9]{16}$/.test(id)) throw new DomainError('INVALID_ID', 'Invalid internal repository identifier.', 422);
    return path.join(this.root, 'repositories', id);
  }
  async init() {
    await mkdir(path.dirname(this.canonical), { recursive: true });
    try { return await this.head(); } catch { /* provision only our known fixture */ }
    const seed = path.join(this.root, 'repositories', 'seed');
    await mkdir(seed, { recursive: true });
    await this.write(seed, this.profile.files);
    await git(seed, 'init', '-b', 'main');
    await git(seed, 'add', '.');
    await git(seed, 'commit', '-m', `Seed ${this.profile.name} synthetic fixture`);
    await git(path.dirname(this.canonical), 'clone', '--bare', '--no-hardlinks', seed, this.canonical);
    await rm(seed, { recursive: true, force: true, maxRetries: 5 });
    return this.head();
  }
  async head() { return git(this.canonical, 'rev-parse', 'refs/heads/main'); }
  async fork(id: string, baseOid: string) {
    oidSchema.parse(baseOid);
    const folder = this.location(id);
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
    await git(path.dirname(this.canonical), 'clone', '--no-hardlinks', '--no-checkout', this.canonical, folder);
    await git(folder, 'checkout', '--detach', baseOid);
    // Attempt repositories have no remote or canonical write capability.
    await git(folder, 'remote', 'remove', 'origin');
    return folder;
  }
  async write(folder: string, files: Record<string, string>) {
    for (const [name, content] of Object.entries(files)) {
      assertPath(name);
      if (Buffer.byteLength(content) > 2 * 1024 * 1024) throw new DomainError('SCOPE_VIOLATION', 'File is too large.', 422);
      await mkdir(path.dirname(path.join(folder, name)), { recursive: true });
      await writeFile(path.join(folder, name), content);
    }
  }
  async commit(folder: string, message: string) {
    await git(folder, 'add', '--all');
    await git(folder, 'commit', '--allow-empty', '-m', message);
    return git(folder, 'rev-parse', 'HEAD');
  }
  async inspect(folder: string, base: string, head: string) {
    oidSchema.parse(base); oidSchema.parse(head);
    await git(folder, 'merge-base', '--is-ancestor', base, head);
    const modes = await git(folder, 'ls-tree', '-r', head);
    if (modes.split('\n').some(l => /^(120000|160000)/.test(l))) throw new DomainError('SCOPE_VIOLATION', 'Symlinks and submodules are unsupported.', 422);
    const paths = (await git(folder, 'diff', '--name-only', '--no-renames', base, head)).split('\n').filter(Boolean);
    const diff = await git(folder, 'diff', '--no-ext-diff', '--no-textconv', '--no-color', base, head, '--');
    return { paths, diff };
  }
  async fetchCandidate(folder: string, attemptId: string, head: string) {
    oidSchema.parse(head);
    await git(folder, 'fetch', '--no-tags', this.location(attemptId), head);
  }
  async publish(folder: string, expected: string, next: string) {
    oidSchema.parse(expected); oidSchema.parse(next);
    await git(this.canonical, 'fetch', '--no-tags', folder, next);
    await git(this.canonical, 'merge-base', '--is-ancestor', expected, next);
    // Atomic expected-value update. Never uses an implicit tracking branch.
    try { await git(this.canonical, 'update-ref', 'refs/heads/main', next, expected); }
    catch { if (await this.head() !== next) throw new DomainError('CANDIDATE_STALE', 'Canonical main changed; the guarded update was refused.'); }
    return this.head();
  }
  async readPinned(oid: string, name: string) {
    oidSchema.parse(oid); assertPath(name);
    return git(this.canonical, 'show', `${oid}:${name}`);
  }
  async evidencePayload(id: string) {
    if (!/^ev_[a-f0-9]{16}$/.test(id)) throw new DomainError('INVALID_ID', 'Invalid evidence identifier.', 422);
    return readFile(path.join(this.root, 'evidence', `${id}.json`), 'utf8');
  }
}
