import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { protectedHarness } from '../packages/cloud/fixture.generated';
import { CloudClient, CloudHTTPError, accessHeaders, assertArtifactsRemote, cloudOrigin, approvalSchema } from '../scripts/lib/cloud-client';
import { configureDeployment } from '../scripts/lib/deployment';
import { peakOverlap, measureRun } from '../packages/domain/measurements';
import { loadChunked, saveChunked, type ChunkStorage } from '../packages/cloud/persistence';
import type { Snapshot } from '../packages/domain/types';

// Transactional in-memory test double. These tests are NOT deployed Durable Object evidence.
class MemoryStorage {
  values = new Map<string, unknown>(); failAfter = Infinity;
  async transaction<T>(fn: (tx: unknown) => Promise<T>) {
    const next = structuredClone(this.values); let puts = 0;
    const result = await fn({ get: async (key: string) => structuredClone(next.get(key)),
      put: async (key: string, value: unknown) => { if (++puts === this.failAfter) throw new Error('Injected storage failure'); next.set(key, structuredClone(value)); },
      delete: async (key: string) => next.delete(key) });
    this.values = next; return result;
  }
  asStorage() { return this as unknown as ChunkStorage; }
}
describe('Transactional bounded state chunks (simulated storage)', () => {
  it('keeps the generated controller harness equal to the normalized source on every host', async () => {
    expect(protectedHarness).toBe((await readFile('packages/validation/harness.mjs', 'utf8')).replace(/\r\n/g, '\n'));
  });
  it('round-trips large Unicode state and migrates the legacy record', async () => {
    const storage = new MemoryStorage(); storage.values.set('mesh', { version: 1 });
    expect(await loadChunked(storage.asStorage(), 'mesh')).toEqual({ version: 1 });
    const state = { version: 2, diff: 'route 🚆\n'.repeat(30000) };
    await saveChunked(storage.asStorage(), 'mesh', state);
    expect(storage.values.has('mesh')).toBe(false);
    expect([...storage.values.values()].filter(v => v instanceof Uint8Array).every(v => (v as Uint8Array).byteLength <= 60000)).toBe(true);
    expect(await loadChunked(storage.asStorage(), 'mesh')).toEqual(state);
  });
  it('rolls back partial writes, removes excess chunks, and refuses corrupted content', async () => {
    const storage = new MemoryStorage(), s = storage.asStorage();
    await saveChunked(s, 'mesh', { text: 'x'.repeat(180000) });
    storage.failAfter = 2;
    await expect(saveChunked(s, 'mesh', { text: 'y'.repeat(190000) })).rejects.toThrow('Injected');
    expect(await loadChunked(s, 'mesh')).toEqual({ text: 'x'.repeat(180000) });
    storage.failAfter = Infinity; await saveChunked(s, 'mesh', { text: 'short' });
    expect(storage.values.has('mesh:part:1')).toBe(false);
    (storage.values.get('mesh:part:0') as Uint8Array)[0] ^= 1;
    await expect(loadChunked(s, 'mesh')).rejects.toThrow('digest mismatch');
  });
  it('refuses an oversized state before changing existing storage', async () => {
    const storage = new MemoryStorage(); await saveChunked(storage.asStorage(), 'mesh', { saved: true });
    await expect(saveChunked(storage.asStorage(), 'mesh', { text: 'x'.repeat(8 * 1024 * 1024) })).rejects.toThrow('bounded');
    expect(await loadChunked(storage.asStorage(), 'mesh')).toEqual({ saved: true });
  });
});
describe('Credential-bearing deployment requests (mock transport)', () => {
  it.each(['http://example.workers.dev', 'https://user:pass@example.workers.dev', 'https://example.workers.dev/path', 'https://example.workers.dev?key=secret', 'https://127.0.0.1'])('refuses an unsafe origin: %s', origin => expect(() => cloudOrigin(origin)).toThrow());
  it('combines Access and the separate internal token without following redirects or leaking errors', async () => {
    let headers = new Headers(), redirect: RequestRedirect | undefined;
    const env = { CF_ACCESS_JWT: 'test-session', DEMO_UPLOAD_TOKEN: 'a'.repeat(32) };
    const client = new CloudClient('https://test.workers.dev', env, (async (_url, options) => { headers = new Headers(options?.headers); redirect = options?.redirect; return Response.json({ code: 'FORBIDDEN', message: 'sensitive-upstream-body' }, { status: 403 }); }) as typeof fetch);
    await expect(client.request('/api/internal/publish-demo', { method: 'POST', internal: true, body: {} })).rejects.toThrow(CloudHTTPError);
    expect(headers.get('cookie')).toBe('CF_Authorization=test-session'); expect(headers.get('authorization')).toBe(`Bearer ${'a'.repeat(32)}`); expect(redirect).toBe('error');
    await expect(client.request('//attacker.invalid/api/steal')).rejects.toThrow('same-origin');
    await expect(client.request('/api/v1/health')).rejects.not.toThrow('sensitive-upstream-body');
  });
  it('validates the actual configured namespace, not a hard-coded smoke namespace', () => {
    expect(assertArtifactsRemote('https://account.artifacts.cloudflare.net/git/reviewed-namespace/repo', 'reviewed-namespace').pathname).toContain('/git/reviewed-namespace/');
    for (const url of ['https://account.artifacts.cloudflare.net/git/other/repo', 'https://account.artifacts.cloudflare.net.evil.test/git/reviewed-namespace/repo', 'https://account.artifacts.cloudflare.net/git/reviewed-namespace/repo/extra', 'https://account.artifacts.cloudflare.net/git/reviewed-namespace/repo?token=bad']) expect(() => assertArtifactsRemote(url, 'reviewed-namespace')).toThrow();
    expect(() => accessHeaders({ CF_ACCESS_CLIENT_ID: 'only-half' })).toThrow('both');
  });
  it('rejects undefined or unbounded approvals and placeholder deployment resources', () => {
    expect(approvalSchema.safeParse({ approvedBy: 'test-owner', maxCloudUsd: Infinity }).success).toBe(false);
    expect(() => configureDeployment({}, { accountId: '0'.repeat(32), workerName: 'worker', workspaceId: 'workspace', databaseId: '00000000-0000-0000-0000-000000000000', databaseName: 'members', bucketName: 'evidence', artifactsNamespace: 'project', accessIssuer: 'https://your-team.cloudflareaccess.com', accessAudience: 'replace-with-the-real-audience' })).toThrow();
  });
});
describe('Evidence accounting, not inference simulation claims', () => {
  it('counts interval overlaps conservatively at shared boundaries and ignores missing ends', () => {
    const interval = (start: number, end?: number) => ({ startedAt: new Date(start).toISOString(), finishedAt: end === undefined ? undefined : new Date(end).toISOString() });
    expect(peakOverlap([interval(0, 10), interval(10, 20), interval(5, 15), interval(0)])).toBe(2);
    expect(peakOverlap([interval(5, 5)])).toBe(0);
  });
  it('never promotes scripted provider intervals into real inference evidence', () => {
    const data = { mode: 'live', environment: 'local', attempts: [], candidates: [], receipts: [], project: { canonicalHead: '' }, providerCalls: [{ id: 'c', attemptId: 'a', provider: 'scripted-test-double', model: 'fixture', startedAt: new Date(0).toISOString(), finishedAt: new Date(100).toISOString(), outcome: 'succeeded' }] } as unknown as Snapshot;
    expect(measureRun(data).successfulRealProviderCalls).toBe(0); expect(measureRun(data).threeLiveCandidates).toBe(false);
  });
});
