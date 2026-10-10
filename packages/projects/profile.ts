import { z } from 'zod';
import { assertPath, assertScope, digest, DomainError } from '../domain/guards';

export const projectIdSchema = z.string().regex(/^[a-z][a-z0-9-]{2,47}$/);
const identifier = z.string().regex(/^[a-z][a-z0-9-]{1,49}$/);
const paths = z.array(z.string().max(200)).min(1).max(128);
const textFiles = z.record(z.string().max(100000));
export const projectProfileSchema = z.object({
  schemaVersion: z.literal(1), id: projectIdSchema, version: z.number().int().positive(),
  name: z.string().min(3).max(80), description: z.string().min(10).max(1000),
  files: textFiles,
  contract: z.object({ title: z.string().min(3).max(120), outcome: z.string().min(10).max(3000),
    criteria: z.array(z.object({ id: identifier, text: z.string().min(3).max(500) })).min(1).max(128),
    allowedPaths: paths, forbiddenPaths: z.array(z.string()).min(1).max(128) }).strict(),
  tasks: z.array(z.object({ kind: identifier, title: z.string().min(3).max(120), description: z.string().min(10).max(1500),
    paths, criteria: z.array(identifier).min(1).max(128), patch: textFiles,
    intent: z.string().min(3).max(1200), budgetTurns: z.number().int().min(3).max(40).default(16) }).strict()).min(1).max(128),
  checks: z.array(z.object({ name: z.string().min(3).max(200), module: z.string().regex(/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/),
    method: z.string().regex(/^[a-zA-Z_$][\w$]*$/), args: z.array(z.unknown()).max(20),
    expected: z.unknown().optional(), contains: z.string().optional(), requires: z.array(identifier).default([]) }).strict()
    .refine(c => (Object.hasOwn(c, 'expected') && c.expected !== undefined) !== (c.contains !== undefined), 'Supply exactly one expected value or substring.')).min(1).max(256),
  fixtureResolution: z.object({ label: z.string().min(3).max(80), requires: z.array(identifier).min(2), files: textFiles }).strict().optional(),
}).strict();
export type ProjectProfile = z.infer<typeof projectProfileSchema>;
export type ProjectProfileView = {
  id: string; name: string; digest: string; files: string[];
  tasks: Pick<ProjectProfile['tasks'][number], 'kind' | 'title' | 'description' | 'paths' | 'criteria' | 'budgetTurns'>[];
  fixtureResolution?: { label: string; requires: string[] };
  limits: { tasks: number; concurrency: number; selectedCandidates: number };
};
export const limits = Object.freeze({ tasks: 128, concurrency: 16, selectedCandidates: 32 });
export function parseProfile(input: unknown): ProjectProfile {
  const p = projectProfileSchema.parse(input);
  if (new TextEncoder().encode(JSON.stringify(p)).length > 1500000 || !Object.keys(p.files).length || Object.keys(p.files).length > 128) throw new DomainError('PROFILE_LIMIT', 'A profile supports 1–128 bounded text files and at most 1.5 MB.', 422);
  for (const files of [p.files, ...p.tasks.map(t => t.patch), p.fixtureResolution?.files || {}]) {
    if (Object.values(files).some(text => new TextEncoder().encode(text).length > 100000)) throw new DomainError('PROFILE_LIMIT', 'Each profile source/patch/resolution file must fit the 100,000-byte execution limit.', 422);
  }
  Object.keys(p.files).forEach(assertPath);
  p.contract.allowedPaths.forEach(assertPath);
  const criteria = new Set(p.contract.criteria.map(c => c.id)), kinds = new Set(p.tasks.map(t => t.kind));
  if (criteria.size !== p.contract.criteria.length || kinds.size !== p.tasks.length) throw new Error('Profile criterion and task identifiers must be unique.');
  for (const task of p.tasks) {
    assertScope(task.paths, p.contract);
    if (task.paths.some(f => !Object.hasOwn(p.files, f)) || task.criteria.some(c => !criteria.has(c))) throw new Error('Profile task refers to an unknown file or criterion.');
    if (!Object.keys(task.patch).length || Object.keys(task.patch).some(f => !task.paths.includes(f))) throw new Error('Fixture patches must be nonempty and confined to the task scope.');
    if (!p.checks.some(c => c.requires.includes(task.kind))) throw new Error('Each task requires at least one controller-owned check.');
  }
  for (const check of p.checks) {
    if (!Object.hasOwn(p.files, `src/${check.module}.ts`) || check.requires.some(k => !kinds.has(k))) throw new Error('Check refers to an unknown module or task.');
  }
  if (new Set(p.checks.map(c => c.name)).size !== p.checks.length) throw new Error('Check names must be unique.');
  if (p.fixtureResolution) {
    assertScope(Object.keys(p.fixtureResolution.files), p.contract);
    if (!Object.keys(p.fixtureResolution.files).length || p.fixtureResolution.requires.some(k => !kinds.has(k))) throw new Error('Invalid fixture resolution.');
  }
  return p;
}
export function profileView(profile: ProjectProfile): ProjectProfileView {
  return { id: profile.id, name: profile.name, digest: digest(profile), files: Object.keys(profile.files),
    tasks: profile.tasks.map(({ kind, title, description, paths, criteria, budgetTurns }) => ({ kind, title, description, paths, criteria, budgetTurns })),
    fixtureResolution: profile.fixtureResolution && { label: profile.fixtureResolution.label, requires: profile.fixtureResolution.requires }, limits };
}
