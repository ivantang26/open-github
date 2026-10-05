import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { MeshState } from '../domain/types';
import type { StatePersistence } from '../runner/protocol';

export class FilePersistence implements StatePersistence {
  constructor(private root: string) {}
  async load() {
    await mkdir(this.root, { recursive: true });
    try { return JSON.parse(await readFile(path.join(this.root, 'state.json'), 'utf8')) as MeshState; }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; return undefined; }
  }
  async save(state: MeshState) {
    const file = path.join(this.root, 'state.json');
    await writeFile(`${file}.tmp`, JSON.stringify(state, null, 2)); await rename(`${file}.tmp`, file);
  }
}
