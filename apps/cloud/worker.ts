import { DurableObject } from 'cloudflare:workers';
import { z } from 'zod';
import { ArtifactsRepositoryStore } from '../../packages/repositories/artifacts';
import { competitionAPI } from '../../packages/cloud/http';
import type { P0Bindings } from '../../packages/cloud/bindings';
export { ProjectCoordinator } from '../../packages/cloud/project';
export { ExecutionSandbox, GitEgress } from '../../packages/cloud/sandbox';

type Bindings = P0Bindings & { ASSETS: Fetcher; DEMO_STORE: DurableObjectNamespace<DemoStore>; DEMO_UPLOAD_TOKEN?: string; PUBLIC_DEMO: RateLimit };
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
async function authorized(request: Request, secret?: string) {
  if (!secret || secret.length < 32) return false;
  const encode = (value: string) => new TextEncoder().encode(value);
  const supplied = request.headers.get('authorization')?.replace(/^Bearer /, '') || '';
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', encode(secret)), crypto.subtle.digest('SHA-256', encode(supplied))]);
  return new Uint8Array(a).reduce((difference, byte, i) => difference | (byte ^ new Uint8Array(b)[i]), 0) === 0;
}
async function body(request: Request) {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new Error('JSON content type required.');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('A body is required.');
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > 2_000_000) { await reader.cancel(); throw new Error('Payload limit exceeded.'); } chunks.push(value); }
  const combined = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { combined.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(combined));
}
export default {
  async fetch(request: Request, env: Bindings): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (url.pathname.startsWith('/api/internal/')) {
      if (!await authorized(request, env.DEMO_UPLOAD_TOKEN)) return json({ code: 'FORBIDDEN', message: 'Operator authorization required.' }, 403);
      if (request.method !== 'POST') return json({ code: 'METHOD_NOT_ALLOWED' }, 405);
      return env.DEMO_STORE.get(env.DEMO_STORE.idFromName('public-fixture')).fetch(request);
    }
    if (url.pathname === '/api/v1/demo' || url.pathname === '/api/v1/demo/files') {
      if (!(await env.PUBLIC_DEMO.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' })).success) return json({ code: 'RATE_LIMIT', message: 'Wait before requesting more replay data.' }, 429);
      if (request.method !== 'GET') return json({ code: 'FORBIDDEN', message: 'Anonymous demonstration is read-only.' }, 403);
      return env.DEMO_STORE.get(env.DEMO_STORE.idFromName('public-fixture')).fetch(request);
    }
    return competitionAPI(request, env);
  },
};

// Stores a deliberately published replay, NOT task leases or authoritative execution state.
export class DemoStore extends DurableObject<Bindings> {
  async fetch(request: Request): Promise<Response> {
    const pathname = new URL(request.url).pathname;
    try {
      if (pathname === '/api/internal/publish-demo') {
        const input = await body(request) as { snapshot: Record<string, unknown>; files: Record<string, string> };
        const source = z.object({ schemaVersion: z.literal(1), mode: z.enum(['deterministic', 'live']), project: z.object({ id: z.literal('relayboard') }).passthrough(), workspaceId: z.string(), version: z.number(), contracts: z.array(z.unknown()), tasks: z.array(z.unknown()), attempts: z.array(z.unknown()), candidates: z.array(z.unknown()), integrations: z.array(z.unknown()), operations: z.array(z.unknown()), receipts: z.array(z.unknown()), events: z.array(z.unknown()), policy: z.record(z.unknown()), reviewDigests: z.record(z.string()), signals: z.array(z.unknown()).max(200).optional(), weaves: z.array(z.unknown()).max(20).optional() }).parse(input.snapshot);
        const files = z.object({ 'src/export.ts': z.string().max(100000), 'src/empty-state.ts': z.string().max(100000), 'README.md': z.string().max(100000), 'tickets.json': z.string().max(100000) }).strict().parse(input.files);
        await this.ctx.storage.put({ snapshot: { ...source, readOnly: true, authRequired: false, replay: true }, files });
        return json({ published: true, notice: 'The uploaded fixture is now public. This replay never starts execution.' });
      }
      if (pathname === '/api/internal/artifacts-smoke') {
        const input = z.object({ operation: z.enum(['create', 'fork', 'inspect', 'cleanup']), oid: z.string().regex(/^[a-f0-9]{40}$/).optional() }).strict().parse(await body(request));
        const store = new ArtifactsRepositoryStore(this.env.ARTIFACTS);
        let refs = await this.ctx.storage.get<{ canonical: string; fork: string }>('smoke');
        if (input.operation === 'create') {
          if (refs) return json({ code: 'CLEANUP_REQUIRED', message: 'Clean up the previous smoke test first.' }, 409);
          const suffix = crypto.randomUUID().replaceAll('-', '');
          refs = { canonical: `cm-smoke-${suffix}`, fork: `cm-attempt-${suffix}` };
          await this.ctx.storage.put('smoke', refs); // Retain names even if external creation fails.
          const created = await store.createProjectRepository(refs.canonical);
          return json({ name: created.name, remote: created.remote, token: created.token });
        }
        if (!refs) return json({ code: 'NOT_FOUND', message: 'No active disposable smoke resources.' }, 404);
        if (input.operation === 'cleanup') {
          await this.env.ARTIFACTS.delete(refs.fork); await this.env.ARTIFACTS.delete(refs.canonical);
          await this.ctx.storage.delete('smoke'); return json({ deleted: true });
        }
        if (!input.oid) throw new Error('Pinned OID required.');
        if (input.operation === 'fork') return json(await store.createAttemptFork(refs.canonical, refs.fork, input.oid));
        await store.inspectCommit(refs.fork, input.oid);
        const file = await store.readPinnedFile(refs.fork, input.oid, 'README.md');
        return json({ pinnedCommitFound: true, file: file ? await file.text() : null });
      }
      const snapshot = await this.ctx.storage.get<Record<string, unknown>>('snapshot');
      if (!snapshot) return json({ code: 'DEMO_NOT_PUBLISHED', message: 'The operator has not published a sanitized demo snapshot yet.' }, 503);
      if (pathname.endsWith('/files')) {
        const name = new URL(request.url).searchParams.get('path') || '';
        const files = await this.ctx.storage.get<Record<string, string>>('files');
        if (!files || !Object.hasOwn(files, name)) return json({ code: 'NOT_FOUND', message: 'File not published.' }, 404);
        return json({ content: files[name], path: name, oid: (snapshot.project as { canonicalHead: string }).canonicalHead });
      }
      return json(snapshot);
    } catch { return json({ code: 'CLOUD_OPERATION_FAILED', message: 'Validation or cloud operation failed. No execution capability has been granted. Inspect dedicated smoke resources before retrying.' }, 422); }
  }
}
