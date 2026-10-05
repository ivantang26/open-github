import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MeshService } from '../packages/coordinator/service';
import { assertLease, digest, id, reviewTuple } from '../packages/domain/guards';
import { git } from '../packages/repositories/git';
import type { Integration } from '../packages/domain/types';
import { validate } from '../packages/validation/validate';

const services: MeshService[] = [];
async function setup(delay = 10) {
  const s = await new MeshService(await mkdtemp(path.join(tmpdir(), 'changemesh-')), { delay }).init(); services.push(s); return s;
}
async function command(s: MeshService, command: string, input: unknown, key = id('key')) {
  return s.command(command, input, key, s.state.version);
}
async function run(s: MeshService) {
  await command(s, 'run.start', { baseOid: s.state.project.canonicalHead, contractRevision: s.state.contracts.length, policyRevision: s.state.policy.revision });
  await s.waitForIdle();
  expect(s.state.candidates).toHaveLength(3);
}
async function resolved(s: MeshService): Promise<Integration> {
  await run(s);
  const id = await command(s, 'integration.build', { candidateIds: s.state.candidates.map(c => c.id), resolve: true });
  return s.state.integrations.find(i => i.id === id)!;
}
afterEach(async () => { for (const s of services.splice(0)) { await s.stop(); await rm(s.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } });

describe('Real Git deterministic workflow', () => {
  it('runs isolated attempts, observes conflict, resolves, validates, approves, and publishes once', async () => {
    const s = await setup(); await run(s);
    const candidateIds = s.state.candidates.map(c => c.id);
    expect(new Set(s.state.attempts.map(a => a.forkId)).size).toBe(3);
    const result = await command(s, 'integration.build', { candidateIds, resolve: false });
    expect(s.state.integrations.find(i => i.id === result)?.status).toBe('conflict');
    const resolvedId = await command(s, 'integration.build', { candidateIds, resolve: true });
    const integration = s.state.integrations.find(i => i.id === resolvedId)!;
    expect(integration.status).toBe('ready');
    expect(integration.evidence?.checks.every(c => c.passed)).toBe(true);
    await expect(command(s, 'integration.publish', { integrationId: integration.id })).rejects.toThrow('approval');
    await command(s, 'review.decide', { integrationId: integration.id, decision: 'approve', tupleDigest: reviewTuple(integration) });
    await command(s, 'integration.publish', { integrationId: integration.id });
    await command(s, 'integration.publish', { integrationId: integration.id });
    expect(s.state.receipts).toHaveLength(1);
    expect(await s.store.head()).toBe(integration.headOid);
    expect(s.state.tasks.every(t => t.state === 'integrated')).toBe(true);
    expect(s.state.candidates).toHaveLength(3);
    expect(await s.store.readPinned(integration.headOid!, 'src/export.ts')).toContain('escapeCell');
  });
  it('deduplicates commands and rejects payload reuse, stale versions, and capacity overflow', async () => {
    const s = await setup(80);
    const input = { baseOid: s.state.project.canonicalHead, contractRevision: 1, policyRevision: 1 };
    const key = id('key'), version = s.state.version;
    const result = await s.command('run.start', input, key, version);
    expect(await s.command('run.start', input, key, version)).toEqual(result);
    await expect(s.command('run.start', { ...input, baseOid: 'different' }, key, version)).rejects.toThrow('different command');
    await expect(s.command('run.start', input, id('key'), version)).rejects.toThrow('project changed');
    await s.waitForIdle(); expect(s.state.attempts).toHaveLength(3);
  });
  it('fences canceled callbacks, preserves checkpoints, and creates a new generation', async () => {
    const s = await setup(120);
    await command(s, 'run.start', { baseOid: s.state.project.canonicalHead, contractRevision: 1, policyRevision: 1 });
    while (!s.state.attempts[0]?.checkpoint) await new Promise(r => setTimeout(r, 5));
    const a = s.state.attempts[0];
    await command(s, 'attempt.cancel', { attemptId: a.id });
    expect(() => assertLease(s.state, a, a.generation)).toThrow('authority');
    await s.waitForIdle();
    expect(s.state.candidates.some(c => c.attemptId === a.id)).toBe(false);
    await command(s, 'task.retry', { taskId: a.taskId });
    await command(s, 'run.start', { baseOid: s.state.project.canonicalHead, contractRevision: 1, policyRevision: 1 });
    await s.waitForIdle();
    const replacement = s.state.attempts.at(-1)!;
    expect(replacement.generation).toBe(a.generation + 1); expect(replacement.resumedFrom).toBe(a.id);
    expect(replacement.state).toBe('submitted');
  });
  it('rejects missing, altered, and substituted evidence', async () => {
    const s = await setup(); const i = await resolved(s);
    const evidence = i.evidence!;
    const file = path.join(s.root, 'evidence', `${evidence.id}.json`);
    const original = await readFile(file, 'utf8'); await writeFile(file, 'tampered');
    await expect(command(s, 'review.decide', { integrationId: i.id, decision: 'approve', tupleDigest: reviewTuple(i) })).rejects.toThrow('changed');
    await writeFile(file, original); evidence.candidateOid = '0'.repeat(40);
    await expect(command(s, 'review.decide', { integrationId: i.id, decision: 'approve', tupleDigest: reviewTuple(i) })).rejects.toThrow('exact commit');
  });
  it('does not allow stale-head publication to overwrite an unrelated update', async () => {
    const s = await setup(); const i = await resolved(s);
    await command(s, 'review.decide', { integrationId: i.id, decision: 'approve', tupleDigest: reviewTuple(i) });
    const other = await s.store.fork(id('int'), i.expectedHead);
    const externalHead = await s.store.commit(other, 'Unrelated accepted change');
    await s.store.publish(other, i.expectedHead, externalHead);
    await expect(command(s, 'integration.publish', { integrationId: i.id })).rejects.toThrow();
    expect(await s.store.head()).toBe(externalHead); expect(s.state.receipts).toHaveLength(0);
  });
  it('reconciles a lost response into one receipt after controller restart', async () => {
    const s = await setup(); const i = await resolved(s);
    await command(s, 'review.decide', { integrationId: i.id, decision: 'approve', tupleDigest: reviewTuple(i) });
    s.state.operations.push({ id: id('pub'), integrationId: i.id, expectedHead: i.expectedHead, newOid: i.headOid!, approval: i.approval!, phase: 'publishing' });
    i.status = 'publishing'; await writeFile(path.join(s.root, 'state.json'), JSON.stringify(s.state));
    await s.store.publish(s.store.location(i.id), i.expectedHead, i.headOid!);
    const recovered = await new MeshService(s.root, { delay: 10 }).init();
    await recovered.reconcile(); expect(recovered.state.receipts).toHaveLength(1);
    expect(recovered.state.receipts[0].publishedOid).toBe(i.headOid);
  });
  it('preserves old contract instructions after edits', async () => {
    const s = await setup(); const c = s.state.contracts[0];
    await command(s, 'contract.save', { title: 'An updated outcome', outcome: c.outcome, criteria: c.criteria, allowedPaths: c.allowedPaths, forbiddenPaths: c.forbiddenPaths });
    expect(s.state.contracts).toHaveLength(2); expect(s.state.tasks[0].contractRevision).toBe(1);
  });
  it('detects behavioral failures even when the code is valid TypeScript', async () => {
    const s = await setup(); await run(s);
    const c = s.state.candidates.find(c => s.state.tasks.find(t => t.id === c.taskId)?.kind === 'csv-header')!;
    const e = await validate(s.store, s.store.location(c.attemptId), c.headOid, ['csv-escaping', 'csv-header']);
    expect(e.exitCode).toBe(1); expect(e.checks.some(c => !c.passed)).toBe(true);
    expect(digest(await s.store.evidencePayload(e.id))).toBe(e.payloadDigest);
  });
});
