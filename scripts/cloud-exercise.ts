import { mkdir, writeFile } from 'node:fs/promises';
import { CloudClient, CloudHTTPError, spendingApproval } from './lib/cloud-client';
import { sourceIdentity, safeOutput } from './lib/source';
import { measureRun } from '../packages/domain/measurements';
import { projectIdSchema } from '../packages/projects/profile';
import { reserveTrial } from './lib/spending';
import type { Snapshot } from '../packages/domain/types';
try { process.loadEnvFile?.('.env'); } catch { /* Optional. */ }
const argument = (flag: string, fallback = '') => { const i = process.argv.indexOf(flag); return i < 0 ? fallback : process.argv[i + 1] || ''; };
if (!process.argv.includes('--confirm-spend')) throw new Error('An actual cloud exercise creates paid work. Pass --confirm-spend only with an approved finite envelope.');
const approval = await spendingApproval();
if (!process.env.CF_ACCESS_JWT) throw new Error('Set CF_ACCESS_JWT from an authorized human Access session. The Worker separately verifies D1 membership.');
const projectId = projectIdSchema.parse(argument('--project'));
const template = projectIdSchema.parse(argument('--template', 'relayboard'));
const expectedMode = argument('--mode', 'deterministic');
const concurrency = Number(argument('--concurrency', '3')), trial = Number(argument('--trial', '1'));
if (![1, 3].includes(concurrency) || !Number.isInteger(trial) || trial < 1 || trial > 10) throw new Error('Use concurrency 1 or 3 and trial 1..10.');
if (!['live', 'deterministic'].includes(expectedMode)) throw new Error('Use --mode deterministic or live.');
if (expectedMode === 'live' && (!approval.model || approval.maxModelUsd <= 0 || approval.maxAttempts < 3)) throw new Error('This approval does not authorize live attempts.');
const client = new CloudClient(process.env.CHANGEMESH_CLOUD_URL!);
const prefix = `/api/v1/projects/${projectId}`;
const output = safeOutput(argument('--out', `release/cloud-${projectId}.json`));
const startedAt = new Date().toISOString(), source = await sourceIdentity();
const checks: { name: string; passed: boolean }[] = [];
let snapshot: Snapshot | undefined, executionStartedAt: number | undefined, candidatesReadyAt: number | undefined;
const check = (name: string, passed: boolean) => { checks.push({ name, passed }); if (!passed) throw new Error(`Verification failed: ${name}`); };
const refresh = async () => snapshot = await client.request<Snapshot>(prefix);
const command = async (command: string, input: unknown) => {
  const key = crypto.randomUUID();
  for (let retry = 0; ; retry++) {
    await refresh();
    try {
      const response = await client.request<{ result: string; snapshot: Snapshot }>(`${prefix}/commands`, { method: 'POST', key, body: { command, input, expectedVersion: snapshot!.version } });
      snapshot = response.snapshot; return response.result;
    } catch (e) {
      // Retry only an explicit pre-execution version rejection with the SAME inputs/key.
      // Never infer success or change a reviewed tuple after a timeout or authorization failure.
      if (!(e instanceof CloudHTTPError) || e.code !== 'STALE_VERSION' || retry >= 3) throw e;
      await new Promise(r => setTimeout(r, 400));
    }
  }
};
let failure: string | undefined, reservation: Awaited<ReturnType<typeof reserveTrial>> | undefined;
try {
  const health = await client.request<{ environment: string; mode: string; enabled: boolean; verificationEnabled: boolean; sourceDigest?: string }>('/api/v1/health');
  check('Cloud execution is enabled in the requested mode', health.environment === 'cloud' && health.enabled && health.mode === expectedMode);
  check('Deployed implementation matches this exercise source', health.sourceDigest === source.implementationDigest);
  reservation = await reserveTrial(approval, expectedMode, projectId);
  snapshot = await client.request<Snapshot>('/api/v1/projects', { method: 'POST', key: crypto.randomUUID(), body: { projectId, template } });
  let anonymousDenied = false;
  try { await client.request(prefix, { anonymous: true }); } catch (e) { anonymousDenied = e instanceof CloudHTTPError && ([401, 403].includes(e.status) || e.code === 'ACCESS_REDIRECT'); }
  check('Anonymous access to an existing operator project denied', anonymousDenied);
  check('Trial starts from fresh project state', snapshot.attempts.length === 0 && snapshot.receipts.length === 0);
  check('Profile fits the approved attempt count', snapshot.tasks.length <= approval.maxAttempts);
  if (expectedMode === 'live') check('Project token ceiling is within approval', !!snapshot.budget && snapshot.budget.tokenLimit <= approval.tokenLimit);
  await command('policy.save', { concurrency, paused: false, publicationEnabled: true });
  executionStartedAt = Date.now();
  await command('run.start', { baseOid: snapshot.project.canonicalHead, contractRevision: snapshot.contracts.at(-1)!.revision, policyRevision: snapshot.policy.revision });
  const deadline = Date.now() + 12 * 60000;
  do { await new Promise(r => setTimeout(r, 1500)); await refresh(); } while (snapshot!.attempts.some(a => a.state === 'running') && Date.now() < deadline);
  check('All requested candidates were admitted without fixture substitution', snapshot!.candidates.length === snapshot!.tasks.length && snapshot!.attempts.every(a => a.state === 'submitted'));
  candidatesReadyAt = Date.now();
  if (expectedMode === 'live') {
    check('Actual approved provider responded for every candidate', snapshot!.attempts.every(a => a.provider?.provider === 'openai' && a.provider.model === approval.model && snapshot!.providerCalls?.some(c => c.attemptId === a.id && c.outcome === 'succeeded' && c.provider === 'openai')));
    if (concurrency === 3) check('Three live candidate attempts overlap', measureRun(snapshot!).threeLiveCandidates);
  }
  const candidateIds = snapshot!.candidates.map(c => c.id);
  const rawId = await command('integration.build', { candidateIds, resolve: false });
  const raw = snapshot!.integrations.find(i => i.id === rawId)!;
  let integrationId = rawId;
  if (raw.status !== 'ready') {
    if (expectedMode === 'deterministic' || process.argv.includes('--allow-fixture-resolution')) integrationId = await command('integration.build', { candidateIds, resolve: true });
    else {
      console.log(`A live integration needs explicit resolution. Review ${client.origin}/?project=${projectId}#review; no fixture substitution is automatic.`);
      const resolutionDeadline = Date.now() + 15 * 60000;
      do {
        await new Promise(r => setTimeout(r, 2000)); await refresh();
        const resolved = snapshot!.integrations.find(i => i.id !== rawId && i.status === 'ready' && i.expectedHead === raw.expectedHead && i.candidateIds.length === candidateIds.length && candidateIds.every(cid => i.candidateIds.includes(cid)));
        if (resolved) { integrationId = resolved.id; break; }
      } while (Date.now() < resolutionDeadline);
    }
  }
  const integration = snapshot!.integrations.find(i => i.id === integrationId)!;
  check('Exact integration has passing cloud evidence', integration.status === 'ready' && integration.evidence?.candidateOid === integration.headOid && integration.evidence?.exitCode === 0 && !!integration.evidence?.imageDigest?.match(/^sha256:[a-f0-9]{64}$/) && !!integration.evidence?.logRef);
  if (process.argv.includes('--inject-lost-response')) {
    check('Recovery test explicitly enabled on deployment', health.verificationEnabled);
    await command('verification.arm', { integrationId });
  }
  if (process.argv.includes('--approve-test-publication')) {
    console.log('Explicit test-publication authorization supplied. This is automated verification, not measured human review.');
    await command('review.decide', { integrationId, decision: 'approve', tupleDigest: snapshot!.reviewDigests[integrationId], reason: 'Explicitly authorized automated cloud verification.' });
    await command('integration.publish', { integrationId });
  } else {
    console.log(`Review and publish the exact integration in the browser: ${client.origin}/?project=${projectId}#review`);
    console.log(`Waiting for human approval/publication of ${integration.headOid}. No approval is inferred from the test harness.`);
    const reviewDeadline = Date.now() + 15 * 60000;
    do { await new Promise(r => setTimeout(r, 2000)); await refresh(); } while (!snapshot!.receipts.some(r => r.integrationId === integrationId) && Date.now() < reviewDeadline);
  }
  check('One durable receipt binds the exact reviewed integration', snapshot!.receipts.filter(r => r.integrationId === integrationId).length === 1 && snapshot!.project.canonicalHead === integration.headOid);
  await command('integration.publish', { integrationId }); await command('publication.reconcile', {});
  check('Repeated publication/reconciliation does not duplicate the receipt', snapshot!.receipts.filter(r => r.integrationId === integrationId).length === 1);
  if (process.argv.includes('--inject-lost-response')) check('Actual post-push lost response was observed and reconciled', snapshot!.events.some(e => e.type === 'verification.response-lost' && e.entityId === integrationId));
  await command('project.cleanup', {});
} catch (error) {
  failure = error instanceof CloudHTTPError ? error.message : (error as Error).message; console.error(failure);
  if (snapshot?.attempts.some(a => a.state === 'running')) {
    try {
      await command('policy.save', { concurrency: snapshot.policy.concurrency, paused: true, publicationEnabled: false });
      for (const a of snapshot.attempts.filter(a => a.state === 'running')) await command('attempt.cancel', { attemptId: a.id });
    } catch { console.error('Operator action required: verify emergency stop, active leases, resources and pending publication in the deployed project.'); }
  }
}
finally {
  await mkdir('release', { recursive: true });
  await writeFile(output, JSON.stringify({ schemaVersion: 1, kind: expectedMode === 'live' ? 'remote-live-exercise' : 'remote-deterministic-exercise', passed: !failure && checks.every(c => c.passed), startedAt, finishedAt: new Date().toISOString(), source, projectId, template, mode: expectedMode, concurrency, trial, model: expectedMode === 'live' ? approval.model : null, timings: { attemptsMs: candidatesReadyAt && executionStartedAt ? candidatesReadyAt - executionStartedAt : null, humanReviewMs: null }, approval: { approvedBy: approval.approvedBy, expiresAt: approval.expiresAt }, reservation, automatedPublication: process.argv.includes('--approve-test-publication'), humanReviewMs: null, checks, metrics: snapshot && measureRun(snapshot), providerCalls: snapshot?.providerCalls, attempts: snapshot?.attempts, candidates: snapshot?.candidates, signals: snapshot?.signals, integrationResolutions: snapshot?.integrations.map(i => ({ id: i.id, status: i.status, adapter: i.resolutionAttempt?.adapter || null, filesDigest: i.resolutionAttempt?.filesDigest || null })), receipts: snapshot?.receipts, failure, limitation: 'This exercise is not a complete penetration test, an independent install, a benchmark on its own, or competition submission. Referenced cloud repositories/evidence remain retained and can incur charges.' }, null, 2));
  if (failure) process.exitCode = 1;
}
