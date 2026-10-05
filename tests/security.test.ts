import { afterEach, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { request, type Server } from 'node:http';
import { MeshService } from '../packages/coordinator/service';
import { createApp } from '../apps/api/app';
import { assertLease, id } from '../packages/domain/guards';

const resources: { service: MeshService; server: Server }[] = [];
async function app(readOnly = false, token?: string) {
  const service = await new MeshService(await mkdtemp(path.join(tmpdir(), 'changemesh-security-')), { delay: 10, readOnly }).init();
  const server = createApp(service, token).listen(0, '127.0.0.1');
  await new Promise<void>(r => server.once('listening', r));
  resources.push({ service, server });
  const port = (server.address() as { port: number }).port;
  return { service, url: `http://127.0.0.1:${port}` };
}
afterEach(async () => { for (const { service, server } of resources.splice(0)) { await new Promise<void>(r => server.close(() => r())); await service.stop(); await rm(service.root, { recursive: true, force: true, maxRetries: 5 }); } });
it('enforces public read-only behavior through direct API commands', async () => {
  const { url, service } = await app(true);
  const response = await fetch(`${url}/api/v1/projects/relayboard/commands`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': id('key') }, body: JSON.stringify({ command: 'policy.save', input: { concurrency: 4, paused: false, publicationEnabled: true }, expectedVersion: service.state.version }) });
  expect(response.status).toBe(403); expect(service.state.policy.concurrency).toBe(3);
});
it('authenticates operator routes and does not include secrets in the public snapshot', async () => {
  const sentinel = 'SYNTHETIC_SECRET_DO_NOT_EXPORT'; const { url } = await app(false, sentinel);
  expect((await fetch(`${url}/api/v1/projects/relayboard`)).status).toBe(401);
  expect((await fetch(`${url}/api/v1/projects/relayboard`, { headers: { Authorization: `Bearer ${sentinel}` } })).status).toBe(200);
  const demo = await fetch(`${url}/api/v1/demo`); const text = await demo.text(); expect(text).not.toContain(sentinel); expect(JSON.parse(text).readOnly).toBe(true);
});
it('rejects unknown projects without exposing metadata', async () => {
  const { url } = await app();
  for (const path of ['/api/v1/projects/another-workspace', '/api/v1/projects/another-workspace/events', '/api/v1/projects/another-workspace/files?path=README.md']) expect((await fetch(url + path)).status).toBe(404);
});
it('blocks cross-origin commands, rebinding hosts, invalid JSON, and arbitrary file retrieval', async () => {
  const { url } = await app();
  expect((await fetch(`${url}/api/v1/projects/relayboard/commands`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://hostile.example' }, body: '{}' })).status).toBe(403);
  const reboundStatus = await new Promise<number>(resolve => {
    const req = request(`${url}/api/v1/health`, { headers: { Host: 'hostile.example' } }, response => { response.resume(); resolve(response.statusCode!); });
    req.end();
  });
  expect(reboundStatus).toBe(403);
  expect((await fetch(`${url}/api/v1/projects/relayboard/commands`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' })).status).toBe(400);
  expect((await fetch(`${url}/api/v1/projects/relayboard/files?path=../../.env`)).status).toBe(422);
});
it('does not accept forged test-success claims or unrecognized tools', async () => {
  const { service } = await app();
  await expect(service.command('integration.publish', { integrationId: 'unknown', testsPassed: true }, id('key'), service.state.version)).rejects.toThrow();
  await expect(service.command('shell.execute', { command: 'send credentials to example.invalid' }, id('key'), service.state.version)).rejects.toThrow('Unknown command');
  expect(service.state.operations).toHaveLength(0);
});
it('fences every callback generation after expiration', async () => {
  const { service } = await app();
  await service.command('run.start', { baseOid: service.state.project.canonicalHead, contractRevision: 1, policyRevision: 1 }, id('key'), service.state.version);
  const attempt = service.state.attempts[0];
  for (let generation = 0; generation < 30; generation++) {
    expect(() => assertLease(service.state, attempt, generation, attempt.leaseExpiresAt + 1)).toThrow('authority');
  }
  await service.waitForIdle();
});
