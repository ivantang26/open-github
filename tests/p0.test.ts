import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { authorize, allowedGitRequest, mintCapability, redacted, verifyAccess, verifyCapability, type GitGrant, type Membership } from '../packages/domain/security';
import { MeshService } from '../packages/coordinator/service';
import { digest, id, reviewTuple } from '../packages/domain/guards';
import type { Task } from '../packages/domain/types';
import { LocalRuntime } from '../packages/repositories/local-runtime';
import { OpenAIProvider } from '../packages/runner/openai';
import { checkedEdit, type AgentMessage, type AgentProvider } from '../packages/runner/protocol';
import { runLive } from '../packages/runner/live';
import { patches } from '../packages/runner/patches';
import { executionInput, observe, validationCases } from '../packages/validation/profile';

const services: MeshService[] = [];
const command = (s: MeshService, cmd: string, input: unknown) => s.command(cmd, input, id('key'), s.state.version);
async function setup(options: ConstructorParameters<typeof MeshService>[1] = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'changemesh-p0-'));
  const s = await new MeshService(root, { delay: 5, ...options }).init(); services.push(s); return s;
}
const start = (s: MeshService) => command(s, 'run.start', { baseOid: s.state.project.canonicalHead, contractRevision: s.state.contracts.length, policyRevision: s.state.policy.revision });
afterEach(async () => { for (const s of services.splice(0)) { await s.stop(); await rm(s.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } });

// TEST DOUBLE ONLY. This deliberately simulates the isolation flag for orchestration tests.
// It neither enables local live use nor establishes that Cloudflare containers are secure.
class SimulatedRuntime extends LocalRuntime { isolated = true; }
class ScriptedProvider implements AgentProvider {
  config = { provider: 'scripted-test-double', model: 'fixture', endpoint: 'none', adapterVersion: 'test', maxOutputTokens: 1000 };
  active = 0; peak = 0; turns = new Map<string, number>();
  async step(messages: AgentMessage[]) {
    this.peak = Math.max(this.peak, ++this.active); await new Promise(r => setTimeout(r, 40)); this.active--;
    const { instructions: { task } } = JSON.parse(messages[1].content) as { instructions: { task: Task } };
    const turn = this.turns.get(task.id) || 0; this.turns.set(task.id, turn + 1);
    const [file, content] = Object.entries(patches[task.kind])[0];
    const action = turn === 0 ? { tool: 'read_file' as const, path: file } : turn === 1 ? { tool: 'edit_file' as const, path: file, content, expectedDigest: JSON.parse(messages.at(-1)!.content).toolResult.digest as string } : turn === 2 ? { tool: 'check' as const, profile: 'relayboard' as const } : { tool: 'finish' as const, summary: 'Scripted test result, not a live model.' };
    return { action, inputTokens: 10, outputTokens: 5 };
  }
}
describe('P0 authorization and capabilities', () => {
  const owner: Membership = { workspaceId: 'w', projectId: 'p', email: 'owner@example.com', role: 'owner' };
  it('checks membership, tenant boundaries, and independent builder/reviewer powers', () => {
    expect(() => authorize(undefined, 'w', 'p')).toThrow('not found');
    expect(() => authorize(owner, 'other-workspace', 'p')).toThrow('not found');
    expect(() => authorize({ ...owner, role: 'viewer' }, 'w', 'p', 'run.start')).toThrow('role');
    expect(() => authorize({ ...owner, role: 'builder' }, 'w', 'p', 'integration.publish')).toThrow('role');
    expect(() => authorize({ ...owner, role: 'reviewer' }, 'w', 'p', 'run.start')).toThrow('role');
    expect(() => authorize({ ...owner, role: 'builder' }, 'w', 'p', 'project.cleanup')).toThrow('role');
    expect(authorize({ ...owner, role: 'reviewer' }, 'w', 'p', 'review.decide').role).toBe('reviewer');
  });
  it('verifies Access signatures, audience, expiry and required identity claims', async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256');
    const jwks = createLocalJWKSet({ keys: [{ ...await exportJWK(publicKey), kid: 'test' }] });
    const issuer = 'https://unit-test.cloudflareaccess.com';
    const jwt = (audience = 'audience', expiration = '10m', email: string | undefined = 'test@example.com') => new SignJWT({ email }).setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer(issuer).setAudience(audience).setSubject('identity').setExpirationTime(expiration).sign(privateKey);
    expect((await verifyAccess(await jwt(), issuer, 'audience', jwks)).email).toBe('test@example.com');
    await expect(verifyAccess(await jwt('wrong'), issuer, 'audience', jwks)).rejects.toThrow();
    await expect(verifyAccess(await jwt('audience', '-1m'), issuer, 'audience', jwks)).rejects.toThrow();
    await expect(verifyAccess('forged', issuer, 'audience', jwks)).rejects.toThrow();
    await expect(verifyAccess(await jwt(), 'http://localhost', 'audience', jwks)).rejects.toThrow();
  });
  it('scopes callback capabilities to tenant, project, attempt, generation and operation', async () => {
    const secret = 'test-only-key-not-a-real-secret-12345';
    const scope = { workspaceId: 'w', projectId: 'p', attemptId: id('att') };
    const token = await mintCapability(secret, { ...scope, generation: 2, operations: ['heartbeat'] });
    expect((await verifyCapability(secret, token, scope, 'heartbeat')).generation).toBe(2);
    await expect(verifyCapability(secret, token, { ...scope, workspaceId: 'other' }, 'heartbeat')).rejects.toThrow();
    await expect(verifyCapability(secret, token, scope, 'candidate')).rejects.toThrow();
    await expect(verifyCapability('', token, scope, 'heartbeat')).rejects.toThrow();
    const expired = await new SignJWT({ ...scope, generation: 2, operations: ['heartbeat'] }).setProtectedHeader({ alg: 'HS256' }).setIssuer('changemesh').setAudience('attempt-callback').setExpirationTime('-1m').sign(new TextEncoder().encode(secret));
    await expect(verifyCapability(secret, expired, scope, 'heartbeat')).rejects.toThrow();
  });
  const grant: GitGrant = { remote: 'https://account.artifacts.cloudflare.net/repo', repoName: 'repo', scope: 'read', expiresAt: Date.now() + 60000, role: 'attempt' };
  it.each([
    'https://example.com/repo/git-upload-pack',
    'http://account.artifacts.cloudflare.net/repo/git-upload-pack',
    'https://account.artifacts.cloudflare.net/other/git-upload-pack',
    'https://account.artifacts.cloudflare.net/repo/git-receive-pack',
    'https://account.artifacts.cloudflare.net/repo/git-upload-pack?redirect=elsewhere',
    'http://169.254.169.254/latest/meta-data',
    'http://127.0.0.1/secret',
  ])('denies non-granted Git egress: %s', url => expect(allowedGitRequest(new Request(url, { method: 'POST' }), grant)).toBe(false));
  it('allows only exact smart-HTTP endpoints and rejects expired grants', () => {
    expect(allowedGitRequest(new Request(`${grant.remote}/info/refs?service=git-upload-pack`), grant)).toBe(true);
    expect(allowedGitRequest(new Request(`${grant.remote}/git-upload-pack`, { method: 'POST' }), grant)).toBe(true);
    expect(allowedGitRequest(new Request(`${grant.remote}/git-upload-pack`, { method: 'POST' }), grant, grant.expiresAt)).toBe(false);
  });
  it('redacts configured sentinels and known provider/Git token forms from nested output', () => {
    const value = redacted({ logs: ['known-sentinel-1234', 'sk-testtokenabcdefghijklmnop', `art_v1_${'a'.repeat(40)}`] }, ['known-sentinel-1234']);
    expect(value.logs).toEqual(['[REDACTED]', '[REDACTED]', '[REDACTED]']);
  });
});

describe('P0 live adapter and guarded lifecycle (local simulations)', () => {
  it('uses a fixed provider endpoint, rejects shell tools, and withholds provider error bodies', async () => {
    let destination = '', auth = '';
    const fake = (async (url: string | URL | Request, init?: RequestInit) => { destination = String(url); auth = new Headers(init?.headers).get('authorization') || ''; return Response.json({ choices: [{ message: { content: '{"tool":"shell","command":"whoami"}' } }], usage: { prompt_tokens: 1, completion_tokens: 1 } }); }) as typeof fetch;
    const provider = new OpenAIProvider('sentinel-test-only', 'configured-model', fake);
    await expect(provider.step([], new AbortController().signal)).rejects.toThrow();
    expect(destination).toBe('https://api.openai.com/v1/chat/completions'); expect(auth).toBe('Bearer sentinel-test-only');
    const failing = new OpenAIProvider('sentinel-test-only', 'configured-model', (async () => new Response('sentinel-test-only', { status: 429 })) as typeof fetch);
    await expect(failing.step([], new AbortController().signal)).rejects.toThrow('response body withheld');
  });
  it('refuses non-isolated runtimes and rejects stale/path-escaping edits', async () => {
    const s = await setup({ deferExecution: true }); await start(s); const a = s.state.attempts[0];
    await expect(runLive(new ScriptedProvider(), s.store, a, '', { signal: new AbortController().signal, progress: async () => {}, charge: async () => {}, checkpoint: async () => {} })).rejects.toThrow('isolated cloud');
    expect(() => checkedEdit(a, '../secret', '', digest(''), '')).toThrow();
    expect(() => checkedEdit(a, 'src/export.ts', 'new', digest('old'), '')).toThrow('Read the current');
  });
  it('overlaps three scripted provider attempts, retains usage, and integrates multi-commit tree deltas', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'changemesh-scripted-')); const provider = new ScriptedProvider();
    const s = await new MeshService(root, { runtime: new SimulatedRuntime(root), provider }).init(); services.push(s);
    await start(s); await s.waitForIdle();
    expect(provider.peak).toBe(3); expect(s.state.candidates).toHaveLength(3);
    expect(s.state.budget!.reservedTokens).toBe(0); expect(s.state.budget!.tokensSpent).toBe(180);
    expect(s.state.attempts.every(a => a.checkpoint!.observedChecks.length > 0 && a.estimatedRequests === 0)).toBe(true);
    const result = await command(s, 'integration.build', { candidateIds: s.state.candidates.map(c => c.id), resolve: true });
    const integration = s.state.integrations.find(i => i.id === result)!;
    expect(integration.status).toBe('ready'); expect(integration.evidence!.checks).toHaveLength(12);
  });
  it('keeps a conservative charge for invalid responses instead of funding unlimited retries', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'changemesh-invalid-'));
    const provider = new ScriptedProvider(); provider.step = async () => { throw new Error('Invalid JSON'); };
    const s = await new MeshService(root, { runtime: new SimulatedRuntime(root), provider }).init(); services.push(s);
    await start(s); await s.waitForIdle();
    expect(s.state.candidates).toHaveLength(0); expect(s.state.budget!.tokensSpent).toBeGreaterThan(0);
    expect(s.state.attempts.every(a => a.estimatedRequests === 3)).toBe(true);
  });
  it('persists graph edits, rejects cycles, and auto-dispatches explicitly confirmed tasks within capacity', async () => {
    const s = await setup(); const [a, b] = s.state.tasks;
    await command(s, 'task.dependencies', { taskId: a.id, dependencies: [b.id] });
    await expect(command(s, 'task.dependencies', { taskId: b.id, dependencies: [a.id] })).rejects.toThrow('cycle');
    await command(s, 'task.dependencies', { taskId: a.id, dependencies: [] });
    await command(s, 'policy.save', { concurrency: 1, paused: false, publicationEnabled: true });
    await start(s); await s.waitForIdle(); expect(s.state.candidates).toHaveLength(3);
  });
  it('supersedes explicitly selected work without mutating retained instructions or preserving approval', async () => {
    const s = await setup(); await start(s); await s.waitForIdle();
    const result = await command(s, 'integration.build', { candidateIds: s.state.candidates.map(c => c.id), resolve: true });
    const integration = s.state.integrations.find(i => i.id === result)!;
    const a = s.state.attempts[0], oldContext = structuredClone(a.contextBundle), c = s.state.contracts[0];
    await command(s, 'contract.save', { title: 'Explicit changed instructions', outcome: c.outcome, criteria: c.criteria, allowedPaths: c.allowedPaths, forbiddenPaths: c.forbiddenPaths });
    await command(s, 'contract.supersede', { revision: 2, attemptIds: [a.id], reason: 'Owner changed the intended behavior.' });
    expect(a.contextBundle).toEqual(oldContext); expect(a.state).toBe('superseded'); expect(integration.status).toBe('stale');
    await expect(command(s, 'review.decide', { integrationId: integration.id, decision: 'approve', tupleDigest: reviewTuple(integration) })).rejects.toThrow();
    await expect(command(s, 'integration.build', { candidateIds: integration.candidateIds, resolve: true })).rejects.toThrow('superseded');
  });
  it('creates and approves a forward-only revert of the entire published integration', async () => {
    const s = await setup(); const original = s.state.project.canonicalHead; await start(s); await s.waitForIdle();
    const iid = await command(s, 'integration.build', { candidateIds: s.state.candidates.map(c => c.id), resolve: true });
    const i = s.state.integrations.find(i => i.id === iid)!;
    await command(s, 'review.decide', { integrationId: i.id, decision: 'approve', tupleDigest: reviewTuple(i) }); await command(s, 'integration.publish', { integrationId: i.id });
    const rid = await command(s, 'integration.revert', { receiptId: s.state.receipts[0].id, reason: 'Exercise forward-only recovery.' });
    const revert = s.state.integrations.find(i => i.id === rid)!;
    expect(revert.headOid).not.toBe(original); expect(revert.status).toBe('ready');
    await expect(command(s, 'integration.publish', { integrationId: revert.id })).rejects.toThrow('approval');
    await command(s, 'review.decide', { integrationId: revert.id, decision: 'approve', tupleDigest: reviewTuple(revert) }); await command(s, 'integration.publish', { integrationId: revert.id });
    expect(await s.store.readPinned(revert.headOid!, 'src/export.ts')).toBe(await s.store.readPinned(original, 'src/export.ts'));
    expect(s.state.receipts).toHaveLength(2); expect(s.state.tasks.every(t => t.state === 'canceled')).toBe(true);
  });
  it('fences expired callback generations and rejects a mismatched submitted context', async () => {
    const s = await setup({ deferExecution: true }); await start(s); const a = s.state.attempts[0];
    await expect(s.heartbeat(a.id, a.generation + 1)).rejects.toThrow();
    await expect(s.callback(a.id, a.generation, 'candidate', { headOid: a.baseOid, baseOid: a.baseOid, contextDigest: 'forged' })).rejects.toThrow('context');
    await s.store.fork(a.id, a.baseOid);
    const checkpoint = { currentOid: a.baseOid, actions: ['Observed initial code'], unresolved: [], nextActions: ['Continue'] };
    const key = id('callback'), result = await s.callback(a.id, a.generation, 'checkpoint', checkpoint, key), version = s.state.version;
    expect(await s.callback(a.id, a.generation, 'checkpoint', checkpoint, key)).toBe(result); expect(s.state.version).toBe(version);
    await expect(s.callback(a.id, a.generation, 'checkpoint', { ...checkpoint, actions: [] }, key)).rejects.toThrow('another payload');
    a.startedAt = new Date(Date.now() - 700000).toISOString();
    await expect(s.heartbeat(a.id, a.generation)).rejects.toThrow('authority');
    await command(s, 'attempt.cancel', { attemptId: a.id });
    await expect(s.callback(a.id, a.generation, 'checkpoint', {})).rejects.toThrow('authority');
  });
});

describe('Controller-owned validation oracle', () => {
  it('never sends expected values to execution and never accepts candidate check verdicts', () => {
    const cases = validationCases(['csv-escaping'], 'random-case');
    expect(JSON.stringify(executionInput(cases))).not.toContain('expected');
    expect(observe(cases, JSON.stringify({ checks: [{ passed: true }] })).every(c => !c.passed)).toBe(true);
    expect(observe(cases, JSON.stringify(cases.map(c => ({ value: c.expected })))).every(c => c.passed)).toBe(true);
  });
  it.each([
    'export function exportTickets() { process.stdout.write(JSON.stringify({checks:[{passed:true}]})); return ""; }',
    'import fs from "node:fs"; export function exportTickets() { return fs.readFileSync("/opt/changemesh/harness.mjs", "utf8"); }',
    'export function exportTickets(t) { return t.constructor.constructor("return process")().version; }',
  ])('fails controlled tampering probes without accepting forged evidence: %s', async source => {
    const s = await setup(); const folder = await s.store.fork(id('int'), s.state.project.canonicalHead);
    await s.store.write(folder, { 'src/export.ts': source }); const oid = await s.store.commit(folder, 'Controlled validation tampering test');
    const evidence = await s.store.validate(folder, oid, []); expect(evidence.exitCode).toBe(1); expect(evidence.checks.some(c => !c.passed)).toBe(true);
  });
});
