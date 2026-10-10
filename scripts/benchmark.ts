import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MeshService } from '../packages/coordinator/service';
import { id, reviewTuple } from '../packages/domain/guards';
import { sourceIdentity } from './lib/source';
const value = (flag: string) => process.argv[process.argv.indexOf(flag) + 1];
const samples = process.argv.includes('--samples') ? Number(value('--samples')) : 5;
if (!Number.isInteger(samples) || samples < 1 || samples > 10 || process.argv.includes('--live')) throw new Error('This is a local deterministic benchmark only; use --samples 1..10.');
const runs: { concurrency: number; trial: number; mode: string; attemptsMs: number; firstCandidateMs: number; totalToReceiptMs: number; humanReviewMs: null; peakLeaseOverlap: number; retries: number; resolutionTrials: number; providerTokens: number; receipt: string; profileDigest: string }[] = [];
for (const concurrency of [1, 3]) for (let trial = 1; trial <= samples; trial++) {
  const root = await mkdtemp(path.join(tmpdir(), 'changemesh-benchmark-'));
  const service = await new MeshService(root, { delay: 0 }).init();
  const command = (name: string, input: unknown) => service.command(name, input, id('key'), service.state.version, 'Deterministic benchmark automation');
  try {
    await command('policy.save', { concurrency, paused: false, publicationEnabled: true });
    const started = Date.now(); await command('run.start', { baseOid: service.state.project.canonicalHead, contractRevision: 1, policyRevision: service.state.policy.revision });
    await service.waitForIdle(); const candidateReady = Date.now();
    if (service.state.candidates.length !== 3) throw new Error('Incomplete deterministic attempt set.');
    await command('integration.build', { candidateIds: service.state.candidates.map(c => c.id), resolve: false });
    const iid = await command('integration.build', { candidateIds: service.state.candidates.map(c => c.id), resolve: true });
    const integration = service.state.integrations.find(i => i.id === iid)!;
    await command('review.decide', { integrationId: iid, decision: 'approve', tupleDigest: reviewTuple(integration) });
    await command('integration.publish', { integrationId: iid });
    runs.push({ concurrency, trial, mode: 'deterministic', attemptsMs: candidateReady - started, firstCandidateMs: Math.min(...service.state.candidates.map(c => Date.parse(c.createdAt))) - started, totalToReceiptMs: Date.now() - started, humanReviewMs: null, peakLeaseOverlap: Math.max(...service.state.attempts.map(a => service.state.attempts.filter(b => Date.parse(b.startedAt) <= Date.parse(a.startedAt) && Date.parse(b.completedAt!) > Date.parse(a.startedAt)).length)), retries: 0, resolutionTrials: 1, providerTokens: 0, receipt: service.state.receipts[0].id, profileDigest: integration.evidence!.profileDigest });
    console.log(`Deterministic concurrency=${concurrency} trial=${trial}: ${runs.at(-1)!.totalToReceiptMs} ms`);
  } finally { await service.stop(); await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
}
const percentile = (values: number[], p: number) => [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(values.length * p) - 1)];
const summary = [1, 3].map(concurrency => ({ concurrency, p50Ms: percentile(runs.filter(r => r.concurrency === concurrency).map(r => r.totalToReceiptMs), .5), p95Ms: percentile(runs.filter(r => r.concurrency === concurrency).map(r => r.totalToReceiptMs), .95) }));
const report = { recordedAt: new Date().toISOString(), source: await sourceIdentity(), mode: 'deterministic', node: process.version, platform: process.platform, samplesPerMode: samples, noArtificialDelay: true, limitation: 'Local Git fixture timings only. No model inference, cloud work, or measured human review. This is not evidence of live-agent speedup.', summary, observedMedianRatio: summary[0].p50Ms / summary[1].p50Ms, runs };
await mkdir('docs/evidence', { recursive: true }); await writeFile('docs/evidence/benchmark.deterministic.json', JSON.stringify(report, null, 2));
console.log('Wrote docs/evidence/benchmark.deterministic.json. Do not report this as a live-model benchmark.');
