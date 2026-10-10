import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { MeshService } from './service';
import { profiles } from '../projects/catalog';
import { projectIdSchema, profileView, type ProjectProfile } from '../projects/profile';
import { DomainError, digest } from '../domain/guards';

const indexSchema = z.object({ projects: z.record(projectIdSchema), keys: z.record(z.string()) });
export class LocalWorkspace {
  private index: z.infer<typeof indexSchema> = { projects: { relayboard: 'relayboard' }, keys: {} };
  private services = new Map<string, Promise<MeshService>>();
  private queue: Promise<unknown> = Promise.resolve();
  constructor(public root: string, private options: ConstructorParameters<typeof MeshService>[1] = {}, public catalog: Record<string, ProjectProfile> = profiles) {}
  async init() {
    try { this.index = indexSchema.parse(JSON.parse(await readFile(path.join(this.root, 'projects.json'), 'utf8'))); }
    catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
    await this.get('relayboard'); return this;
  }
  list() {
    return { projects: Object.entries(this.index.projects).map(([id, template]) => ({ id, template, name: this.catalog[template]?.name || template })),
      templates: Object.values(this.catalog).map(p => ({ id: p.id, name: p.name, description: p.description })), canCreate: !this.options?.readOnly };
  }
  async get(id: string) {
    if (!projectIdSchema.safeParse(id).success || !Object.hasOwn(this.index.projects, id)) throw new DomainError('NOT_FOUND', 'Project not found.', 404);
    if (!this.services.has(id)) {
      const profile = this.catalog[this.index.projects[id]];
      if (!profile) throw new DomainError('PROFILE_MISSING', 'The reviewed profile for this project is not installed.', 503);
      const service = new MeshService(id === 'relayboard' ? this.root : path.join(this.root, 'projects', id), { ...this.options, profile, projectId: id }).init();
      this.services.set(id, service); service.catch(() => this.services.delete(id));
    }
    return this.services.get(id)!;
  }
  async create(id: string, template: string, key: string) {
    const job = this.queue.then(async () => {
      if (this.options?.readOnly) throw new DomainError('FORBIDDEN', 'This workspace is read-only.', 403);
      projectIdSchema.parse(id);
      if (!/^[\w-]{8,100}$/.test(key)) throw new DomainError('INVALID_IDEMPOTENCY_KEY', 'A project creation idempotency key is required.', 422);
      if (!Object.hasOwn(this.catalog, template)) throw new DomainError('NOT_FOUND', 'Reviewed project profile not found.', 404);
      const fingerprint = digest({ id, template });
      if (this.index.keys[key] && this.index.keys[key] !== fingerprint) throw new DomainError('IDEMPOTENCY_CONFLICT', 'This project creation key was already used for different inputs.');
      if (Object.hasOwn(this.index.projects, id) && this.index.projects[id] !== template) throw new DomainError('PROJECT_EXISTS', 'That project uses another immutable profile.');
      if (!Object.hasOwn(this.index.projects, id) && Object.keys(this.index.projects).length >= 32) throw new DomainError('PROJECT_LIMIT', 'At most 32 projects can be retained by this local workspace.');
      if (Object.keys(this.index.keys).length >= 256 && !this.index.keys[key]) throw new DomainError('PROJECT_LIMIT', 'Project creation key retention limit reached.');
      this.index.projects[id] = template; this.index.keys[key] = fingerprint;
      // Persist the logical identity before provisioning; retry never switches its profile.
      await mkdir(this.root, { recursive: true });
      const filename = path.join(this.root, 'projects.json');
      await writeFile(`${filename}.tmp`, JSON.stringify(this.index)); await rename(`${filename}.tmp`, filename);
      return (await this.get(id)).snapshot();
    });
    this.queue = job.catch(() => {}); return job;
  }
  async stop() { await this.queue; await Promise.all([...this.services.values()].map(async s => (await s).stop())); }
}
