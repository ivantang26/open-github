import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { assertPath } from '../domain/guards';
import type { TaskKind } from '../domain/types';
import type { RepositoryRuntime } from '../runner/protocol';
import { GitStore, git } from './git';
import { validate, profileDigest } from '../validation/validate';
export class LocalRuntime extends GitStore implements RepositoryRuntime {
  isolated = false;
  git = git;
  async read(folder: string, file: string) { assertPath(file); return readFile(path.join(folder, file), 'utf8'); }
  profileDigest = () => profileDigest(this.profile);
  validate(folder: string, oid: string, kinds: TaskKind[]) { return validate(this, folder, oid, kinds); }
  async release(_id: string) { /* Local synthetic workspaces remain inspectable until teardown. */ }
}
