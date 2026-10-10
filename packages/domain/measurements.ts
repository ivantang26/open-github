import type { Snapshot } from './types';
export function peakOverlap(intervals: { startedAt: string; finishedAt?: string }[]) {
  const events = intervals.flatMap(i => {
    const start = Date.parse(i.startedAt), end = Date.parse(i.finishedAt || '');
    return Number.isFinite(start) && Number.isFinite(end) && end >= start ? [{ at: start, delta: 1 }, { at: end, delta: -1 }] : [];
  }).sort((a, b) => a.at - b.at || a.delta - b.delta);
  let active = 0, peak = 0;
  for (const e of events) { active += e.delta; peak = Math.max(peak, active); }
  return peak;
}
export function measureRun(data: Snapshot) {
  const calls = data.providerCalls || [];
  const real = calls.filter(c => c.provider === 'openai' && c.outcome === 'succeeded' && !!c.finishedAt);
  const candidateAttempts = new Set(data.candidates.map(c => c.attemptId));
  const realAttempts = new Set(real.filter(c => candidateAttempts.has(c.attemptId)).map(c => c.attemptId));
  const latest = data.receipts.at(-1);
  return {
    mode: data.mode, environment: data.environment || 'local', replay: !!data.replay,
    attempts: data.attempts.length, admittedCandidates: data.candidates.length,
    peakCompletedAttemptOverlap: peakOverlap(data.attempts.map(a => ({ startedAt: a.startedAt, finishedAt: a.completedAt }))),
    successfulRealProviderCalls: real.length, realCandidateAttempts: realAttempts.size,
    peakSuccessfulProviderRequestOverlap: peakOverlap(real),
    pendingProviderCalls: calls.filter(c => c.outcome === 'pending').length,
    failedProviderCalls: calls.filter(c => c.outcome === 'failed').length,
    conservativeRequests: data.attempts.reduce((n, a) => n + (a.estimatedRequests || 0), 0),
    tokensAccounted: data.budget?.tokensSpent || 0,
    signalRetrievals: data.attempts.reduce((n, a) => n + (a.seenSignalIds?.length || 0), 0),
    receipts: data.receipts.length,
    latestReceiptOnMain: !!latest && latest.publishedOid === data.project.canonicalHead,
    pinnedCloudImage: !!latest?.evidence.imageDigest?.match(/^sha256:[a-f0-9]{64}$/),
    retainedCloudEvidence: !!latest?.evidence.logRef,
    threeLiveCandidates: data.environment === 'cloud' && data.mode === 'live' && !data.replay && realAttempts.size >= 3 && peakOverlap(real) >= 3,
    limitation: 'Request intervals are HTTP observations, not provider-side GPU telemetry. Signal retrieval is not proof of agreement or causal improvement. Pending/failed calls never count as successful inference.',
  };
}
