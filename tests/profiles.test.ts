import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MeshService } from '../packages/coordinator/service';
import { LocalWorkspace } from '../packages/coordinator/workspace';
import { id, reviewTuple } from '../packages/domain/guards';
import { relayboard, routekit } from '../packages/projects/catalog';
import { parseProfile, profileView, type ProjectProfile } from '../packages/projects/profile';
import { checkedEdit } from '../packages/runner/protocol';
import { digest } from '../packages/domain/guards';

const roots: string[] = [], services: MeshService[] = [], workspaces: LocalWorkspace[] = [];
const root = async () => { const dir = await mkdtemp(path.join(tmpdir(), 'changemesh-profile-')); roots.push(dir); return dir; };
const setup = async (profile = routekit) => { const s = await new MeshService(await root(), { profile, delay: 0 }).init(); services.push(s); return s; };
const command = (s: MeshService, cmd: string, input: unknown) => s.command(cmd, input, id('key'), s.state.version);
const run = async (s: MeshService) => { await command(s, 'run.start', { baseOid: s.state.project.canonicalHead, contractRevision: s.state.contracts.length, policyRevision: s.state.policy.revision }); await s.waitForIdle(); };
afterEach(async () => { await Promise.all(services.splice(0).map(s => s.stop())); await Promise.all(workspaces.splice(0).map(w => w.stop())); for (const dir of roots.splice(0)) await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); });

describe('Reviewed profiles, not hard-coded CSV coordination', () => {
  it('keeps expected values and fixture patches out of the public profile view', () => {
    const view = profileView(routekit);
    expect(view.tasks).toHaveLength(3); expect(view.limits).toEqual({ tasks: 128, concurrency: 16, selectedCandidates: 32 });
    expect(view).not.toHaveProperty('checks'); expect(view).not.toHaveProperty('files.src/url.ts');
    expect(view.tasks[0]).not.toHaveProperty('patch');
  });
  it('rejects unsafe profile paths, missing oracles and out-of-task fixture edits', () => {
    const bad = structuredClone(routekit); bad.files['../escape.ts'] = 'bad'; expect(() => parseProfile(bad)).toThrow();
    const noOracle = structuredClone(routekit); noOracle.checks = noOracle.checks.filter(c => !c.requires.includes('safe-segments')); expect(() => parseProfile(noOracle)).toThrow('Each task');
    const oversized = structuredClone(routekit); oversized.files['src/url.ts'] = '界'.repeat(40000); expect(() => parseProfile(oversized)).toThrow('100,000-byte');
    const outside = structuredClone(routekit); outside.tasks[0].patch = { 'src/summary.ts': 'outside task' }; expect(() => parseProfile(outside)).toThrow('scope');
  });
  it('runs a second project, retains a real conflict, resolves explicit files, and publishes only after review', async () => {
    const s = await setup(); await run(s);
    expect(s.state.candidates).toHaveLength(3); expect(s.state.project.name).toBe('RouteKit');
    const candidateIds = s.state.candidates.map(c => c.id);
    const conflictId = await command(s, 'integration.build', { candidateIds });
    const conflict = s.state.integrations.find(i => i.id === conflictId)!;
    expect(conflict.status).toBe('conflict'); expect(conflict.conflictFiles!['src/url.ts']).toContain('<<<<<<<');
    const iid = await command(s, 'integration.build', { candidateIds, resolutions: routekit.fixtureResolution!.files });
    const integration = s.state.integrations.find(i => i.id === iid)!;
    expect(integration.status).toBe('ready'); expect(integration.evidence!.checks).toHaveLength(12);
    expect(integration.resolutionAttempt?.adapter).toBe('owner-resolution-v1');
    expect(integration.resolutionAttempt?.filesDigest).toBe(digest(routekit.fixtureResolution!.files));
    await expect(command(s, 'integration.publish', { integrationId: iid })).rejects.toThrow('approval');
    await command(s, 'review.decide', { integrationId: iid, decision: 'approve', tupleDigest: reviewTuple(integration) });
    await command(s, 'integration.publish', { integrationId: iid });
    expect(s.state.receipts).toHaveLength(1); expect(await s.store.head()).toBe(integration.headOid);
    expect(conflict.status).toBe('conflict'); expect(s.state.candidates).toHaveLength(3);
    const revertId = await command(s, 'integration.revert', { receiptId: s.state.receipts[0].id, reason: 'Verify a non-CSV profile revert.' });
    expect(s.state.integrations.find(i => i.id === revertId)?.status).toBe('ready');
  });
  it('rejects resolutions outside scope or unrelated to an observed conflict', async () => {
    const s = await setup(); await run(s); const candidateIds = s.state.candidates.map(c => c.id);
    await expect(command(s, 'integration.build', { candidateIds, resolutions: { '../secret': 'bad' } })).rejects.toThrow('Unsafe');
    await expect(command(s, 'integration.build', { candidateIds: [candidateIds[0]], resolutions: { 'src/url.ts': 'unrelated replacement' } })).rejects.toThrow('observed textual');
  });
  it('runs eight actual local Git attempts with a custom declarative profile and numeric observations', async () => {
    const tasks = Array.from({ length: 8 }, (_, i) => ({ kind: `custom-${i}`, title: `Implement independent value ${i}`, description: `Return the explicitly required numeric value ${i + 1}.`, paths: [`src/value-${i}.ts`], criteria: [`value-${i}`], intent: `Fixture plan: update only value ${i}.`, patch: { [`src/value-${i}.ts`]: `export function value() { return ${i + 1}; }\n` }, budgetTurns: 8 }));
    const profile = parseProfile({ schemaVersion: 1, id: 'number-kit', version: 1, name: 'Number Kit', description: 'A trusted profile exercising a wider independent task graph.',
      files: { 'src/base.ts': 'export function identity(s: string) { return s; }', ...Object.fromEntries(tasks.map(t => [t.paths[0], 'export function value() { return 0; }'])) },
      contract: { title: 'Eight independently checked values', outcome: 'Produce eight specified values without editing other task modules.', criteria: tasks.map((t, i) => ({ id: t.criteria[0], text: `Value ${i} returns ${i + 1}.` })), allowedPaths: tasks.flatMap(t => t.paths), forbiddenPaths: ['src/base.ts', '.github/'] }, tasks,
      checks: [{ name: 'Baseline identity remains intact', module: 'base', method: 'identity', args: ['$NONCE'], expected: '$NONCE' }, { name: 'Bounded structured JSON crosses the VM observation boundary', module: 'base', method: 'identity', args: [{ nested: [1, 'one', true, null] }], expected: { nested: [1, 'one', true, null] } }, ...tasks.map((t, i) => ({ name: `Value ${i} is independently observed`, module: `value-${i}`, method: 'value', args: [], expected: i + 1, requires: [t.kind] }))] });
    const s = await setup(profile); await command(s, 'policy.save', { concurrency: 8, paused: false, publicationEnabled: true }); await run(s);
    expect(s.state.candidates).toHaveLength(8); expect(new Set(s.state.attempts.map(a => a.forkId)).size).toBe(8);
    const iid = await command(s, 'integration.build', { candidateIds: s.state.candidates.map(c => c.id) });
    const integration = s.state.integrations.find(i => i.id === iid)!;
    expect(integration.status).toBe('ready'); expect(integration.evidence!.checks.every(c => c.passed)).toBe(true);
    expect(integration.evidence!.checks).toHaveLength(10);
  });
  it('refuses changing the profile of a retained project', async () => {
    const s = await setup(); await s.stop();
    await expect(new MeshService(s.root, { profile: relayboard }).init()).rejects.toThrow('different profile');
  });
  it('keeps agent edits inside task scope even when the contract allows a peer file', async () => {
    const s = await setup(); await run(s); const attempt = s.state.attempts.find(a => a.contextBundle?.task.kind === 'safe-segments')!;
    expect(() => checkedEdit(attempt, 'src/summary.ts', '', digest(''), 'changed')).toThrow('task scope');
  });
});
describe('Independent project histories', () => {
  it('creates and resumes named projects without resetting existing work or reusing creation keys', async () => {
    const dir = await root(), workspace = await new LocalWorkspace(dir, { delay: 0 }).init(); workspaces.push(workspace);
    const original = await workspace.get('relayboard'); const head = original.state.project.canonicalHead;
    const key = id('create'); await workspace.create('routes-one', 'routekit', key);
    expect((await workspace.create('routes-one', 'routekit', key)).project.id).toBe('routes-one');
    await expect(workspace.create('routes-two', 'routekit', key)).rejects.toThrow('different inputs');
    await expect(workspace.create('routes-one', 'relayboard', id('create'))).rejects.toThrow('another immutable');
    expect(original.state.project.canonicalHead).toBe(head); expect(original.state.attempts).toHaveLength(0);
    const routes = await workspace.get('routes-one'); await run(routes); expect(routes.state.candidates).toHaveLength(3);
    await workspace.stop(); const recovered = await new LocalWorkspace(dir, { delay: 0 }).init(); workspaces.push(recovered);
    expect((await recovered.get('routes-one')).state.candidates).toHaveLength(3);
    expect(recovered.list().projects).toHaveLength(2);
  });
  it('enforces read-only creation and rejects path traversal in project identifiers', async () => {
    const workspace = await new LocalWorkspace(await root(), { readOnly: true }).init(); workspaces.push(workspace);
    await expect(workspace.create('routes-one', 'routekit', id('create'))).rejects.toThrow('read-only');
    await expect(workspace.get('../relayboard')).rejects.toThrow('not found');
  });
});
