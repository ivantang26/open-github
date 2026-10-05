import type { MeshState, Snapshot, Weave } from './types';

type View = Pick<MeshState, 'tasks' | 'attempts' | 'candidates' | 'project' | 'policy' | 'contracts'>;

/** Pure view projections. Declared overlap is a coordination hint, never a conflict verdict. */
export function sharedSurfaces(data: View) {
  const paths = [...new Set(data.tasks.flatMap(t => t.paths))].sort();
  return paths.map(path => {
    const tasks = data.tasks.filter(t => t.paths.includes(path));
    const candidates = data.candidates.filter(c => c.paths.includes(path) && tasks.some(t => t.id === c.taskId && t.attemptIds.at(-1) === c.attemptId) && data.attempts.some(a => a.id === c.attemptId && a.state === 'submitted'));
    return { path, taskIds: tasks.map(t => t.id), candidateIds: candidates.map(c => c.id),
      kind: candidates.length > 1 ? 'observed-overlap' as const : tasks.length > 1 ? 'planned-overlap' as const : 'independent' as const };
  });
}
export function availableCandidates(data: View) {
  return data.candidates.filter(c => data.tasks.some(t => t.id === c.taskId && t.state === 'review' && t.attemptIds.at(-1) === c.attemptId) && data.attempts.some(a => a.id === c.attemptId && a.state === 'submitted'));
}
export function weaveStaleness(data: View, weave: Weave): string | undefined {
  if (weave.expectedHead !== data.project.canonicalHead) return 'Canonical main changed';
  if (weave.policyRevision !== data.policy.revision) return 'Execution policy changed';
  const available = availableCandidates(data);
  if (weave.candidateIds.some(cid => !available.some(c => c.id === cid && c.contractRevision === weave.contractRevision && weave.heads[cid] === c.headOid))) return 'A selected candidate is no longer current';
  return undefined;
}
export function weaveCoverage(data: Pick<Snapshot, 'tasks' | 'attempts' | 'candidates' | 'contracts'>, candidateIds: string[], revision: number) {
  const contract = data.contracts.find(c => c.revision === revision);
  const selected = data.candidates.filter(c => candidateIds.includes(c.id) && c.contractRevision === revision);
  // Claimed coverage is explicitly not evidence. Use pinned task criteria rather than mutable UI tasks.
  const criteria = new Set(selected.flatMap(c => data.attempts.find(a => a.id === c.attemptId)?.contextBundle?.task.criteria || data.tasks.find(t => t.id === c.taskId)?.criteria || []));
  return (contract?.criteria || []).map(c => ({ ...c, selected: criteria.has(c.id) }));
}
