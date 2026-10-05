import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Attempt, Contract, Integration, MeshState, Task } from './types';

export class DomainError extends Error {
  constructor(public code: string, message: string, public status = 409) { super(message); }
}
export const id = (prefix: string) => `${prefix}_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
export const now = () => new Date().toISOString();
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(value);
}
export const digest = (value: unknown) => createHash('sha256').update(typeof value === 'string' ? value : canonical(value)).digest('hex');
export function requireValue<T>(value: T | undefined, message = 'Resource not found'): T {
  if (value === undefined) throw new DomainError('NOT_FOUND', message, 404);
  return value;
}
export const oidSchema = z.string().regex(/^[a-f0-9]{40}$/);
export const contractSchema = z.object({
  title: z.string().trim().min(3).max(120), outcome: z.string().trim().min(10).max(3000),
  criteria: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,50}$/), text: z.string().trim().min(3).max(500) })).min(1).max(12),
  allowedPaths: z.array(z.string().min(1)).min(1).max(20), forbiddenPaths: z.array(z.string().min(1)).min(1).max(20),
}).strict();
export const taskSchema = z.object({
  title: z.string().trim().min(3).max(120), description: z.string().trim().min(10).max(1500),
  kind: z.enum(['csv-escaping', 'csv-header', 'empty-state']),
  criteria: z.array(z.string()).min(1).max(12), dependencies: z.array(z.string()).max(5),
  budgetTurns: z.number().int().min(3).max(20),
}).strict();
export function assertPath(path: string) {
  if (!path || path.startsWith('/') || /[\\:\x00-\x1f]/.test(path) || path.split('/').some(p => !p || p === '.' || p === '..' || p.toLowerCase() === '.git')) {
    throw new DomainError('SCOPE_VIOLATION', `Unsafe repository path: ${path}`, 422);
  }
}
export function assertScope(paths: string[], contract: Pick<Contract, 'allowedPaths' | 'forbiddenPaths'>) {
  const matches = (path: string, rule: string) => path === rule || (rule.endsWith('/') && path.startsWith(rule));
  for (const path of paths) {
    assertPath(path);
    if (!contract.allowedPaths.some(p => matches(path, p)) || contract.forbiddenPaths.some(p => matches(path, p)))
      throw new DomainError('SCOPE_VIOLATION', `${path} is outside the approved edit scope.`, 422);
  }
}
export function assertGraph(tasks: Pick<Task, 'id' | 'dependencies'>[]) {
  const byId = new Map(tasks.map(t => [t.id, t]));
  const visiting = new Set<string>(), visited = new Set<string>();
  const visit = (key: string) => {
    if (visiting.has(key)) throw new DomainError('DEPENDENCY_CYCLE', 'Task dependencies must not contain a cycle.', 422);
    if (visited.has(key)) return;
    const task = byId.get(key);
    if (!task) throw new DomainError('INVALID_DEPENDENCY', 'A dependency does not belong to this project.', 422);
    visiting.add(key); task.dependencies.forEach(visit); visiting.delete(key); visited.add(key);
  };
  tasks.forEach(t => visit(t.id));
}
export function assertLease(state: MeshState, attempt: Attempt, generation: number, time = Date.now()) {
  const task = requireValue(state.tasks.find(t => t.id === attempt.taskId));
  if (attempt.state !== 'running' || attempt.generation !== generation || attempt.leaseExpiresAt <= time || time - Date.parse(attempt.startedAt) >= (attempt.contextBundle?.policy.maxRuntimeSeconds || state.policy.maxRuntimeSeconds) * 1000 || task.attemptIds.at(-1) !== attempt.id)
    throw new DomainError('LEASE_EXPIRED', 'This attempt no longer has authority to update the task.');
}
export function reviewTuple(i: Integration) {
  return digest({ headOid: i.headOid, expectedHead: i.expectedHead, candidateIds: i.candidateIds,
    contractRevision: i.contractRevision, policyRevision: i.policyRevision, evidence: i.evidence, kind: i.kind, revertsOid: i.revertsOid, superseded: i.superseded, resolutionAttempt: i.resolutionAttempt, weaveId: i.weaveId, weaveDigest: i.weaveDigest });
}
export function assertReviewable(state: MeshState, integration: Integration) {
  if (integration.superseded) throw new DomainError('CANDIDATE_STALE', 'This integration has been superseded.');
  if (state.project.canonicalHead !== integration.expectedHead) throw new DomainError('CANDIDATE_STALE', 'Main advanced. Rebuild and validate this integration before approval.');
  if (integration.policyRevision !== state.policy.revision) throw new DomainError('CANDIDATE_STALE', 'The policy changed. Rebuild under the current policy.');
  const evidence = integration.evidence;
  if (!integration.headOid || !evidence || evidence.candidateOid !== integration.headOid || evidence.exitCode !== 0 || !evidence.checks.length || evidence.checks.some(c => !c.passed))
    throw new DomainError('EVIDENCE_INCOMPLETE', 'Passing, retained evidence for this exact commit is required.');
}
