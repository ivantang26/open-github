import express from 'express';
import { timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import { DomainError, id, assertPath } from '../../packages/domain/guards';
import type { MeshService } from '../../packages/coordinator/service';
import type { LocalWorkspace } from '../../packages/coordinator/workspace';
import { projectIdSchema } from '../../packages/projects/profile';
import { ROOT } from '../../packages/repositories/git';

export function createApp(service: MeshService, token?: string, workspace?: LocalWorkspace) {
  const app = express();
  const resolve = (project: string) => workspace ? workspace.get(project) : project === service.state.project.id ? Promise.resolve(service) : Promise.reject(new DomainError('NOT_FOUND', 'Project not found.', 404));
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' });
    const host = (req.hostname || '').toLowerCase();
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) return res.status(403).json({ code: 'FORBIDDEN', message: 'Local-only host required.' });
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const origin = req.get('origin');
      if (origin && !['http://localhost:5173', 'http://127.0.0.1:5173', `http://localhost:${process.env.PORT || 4310}`, `http://127.0.0.1:${process.env.PORT || 4310}`].includes(origin)) return res.status(403).json({ code: 'FORBIDDEN', message: 'Cross-origin writes are not permitted.' });
      if (!req.is('application/json')) return res.status(415).json({ code: 'INVALID_CONTENT_TYPE', message: 'Use application/json.' });
    }
    next();
  });
  app.use(express.json({ limit: '128kb' }));
  const authenticate: express.RequestHandler = (req, res, next) => {
    if (token) {
      const supplied = Buffer.from(req.get('authorization')?.replace(/^Bearer /, '') || ''), expected = Buffer.from(token);
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Enter the operator token in Settings.' });
    }
    next();
  };
  const file = async (mesh: MeshService, req: express.Request) => {
    const name = z.string().max(200).parse(req.query.path); assertPath(name);
    if (!Object.hasOwn(mesh.profile.files, name)) throw new DomainError('NOT_FOUND', 'File not available in this reviewed profile.', 404);
    const snapshot = await mesh.snapshot();
    if (req.query.oid && req.query.oid !== snapshot.project.canonicalHead) throw new DomainError('CANDIDATE_STALE', 'Canonical head changed. Refresh the pinned file.');
    return { path: name, oid: snapshot.project.canonicalHead, content: await mesh.store.readPinned(snapshot.project.canonicalHead, name) };
  };
  app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok', mode: 'deterministic', environment: 'local', cloud: 'not-connected', liveModels: false, instanceId: process.env.CHANGEMESH_INSTANCE_ID || null }));
  app.get('/api/v1/demo', async (req, res) => res.json({ ...await (await resolve(String(req.query.project || service.state.project.id))).snapshot(), readOnly: true }));
  app.get('/api/v1/demo/files', async (req, res) => res.json(await file(await resolve(String(req.query.project || service.state.project.id)), req)));
  app.get('/api/v1/projects', authenticate, (_req, res) => res.json(workspace?.list() || { projects: [{ id: service.state.project.id, name: service.profile.name, template: service.profile.id }], templates: [], canCreate: false }));
  let windowStart = Date.now(), writes = 0;
  app.use('/api/v1/projects', (req, _res, next) => {
    if (req.method === 'POST') {
      if (Date.now() - windowStart > 60000) { windowStart = Date.now(); writes = 0; }
      if (++writes > 120) throw new DomainError('RATE_LIMIT', 'Too many commands. Wait a minute.', 429);
    }
    next();
  });
  app.post('/api/v1/projects', authenticate, async (req, res) => {
    if (!workspace) throw new DomainError('FORBIDDEN', 'Project creation is unavailable.', 403);
    const input = z.object({ projectId: projectIdSchema, template: projectIdSchema }).strict().parse(req.body);
    res.json(await workspace.create(input.projectId, input.template, req.get('idempotency-key') || ''));
  });
  app.use('/api/v1/projects/:projectId', authenticate, async (req, res, next) => { res.locals.mesh = await resolve(String(req.params.projectId)); next(); });
  app.get('/api/v1/projects/:projectId', async (_req, res) => res.json(await (res.locals.mesh as MeshService).snapshot()));
  app.get('/api/v1/projects/:projectId/events', async (req, res) => {
    const after = z.coerce.number().int().min(0).default(0).parse(req.query.after);
    const snapshot = await (res.locals.mesh as MeshService).snapshot();
    res.json({ events: snapshot.events.filter(e => e.sequence > after).slice(0, 100), latestSequence: snapshot.events.at(-1)?.sequence || 0 });
  });
  app.get('/api/v1/projects/:projectId/export', async (_req, res) => res.set('Content-Disposition', 'attachment; filename="changemesh-run.json"').json({ ...await (res.locals.mesh as MeshService).snapshot(), exportedAt: new Date().toISOString(), notice: 'Deterministic local execution. No live model or cloud execution is claimed.' }));
  app.get('/api/v1/projects/:projectId/files', async (req, res) => res.json(await file(res.locals.mesh as MeshService, req)));
  app.post('/api/v1/projects/:projectId/commands', async (req, res) => {
    const mesh = res.locals.mesh as MeshService;
    const data = z.object({ command: z.string().max(80), input: z.unknown(), expectedVersion: z.number().int().min(1) }).strict().parse(req.body);
    const result = await mesh.command(data.command, data.input, req.get('idempotency-key') || '', data.expectedVersion, token ? 'Authenticated operator' : 'Local operator');
    res.json({ result, snapshot: await mesh.snapshot() });
  });
  app.use('/api', (_req, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'Endpoint not found.' }));
  app.use(express.static(path.join(ROOT, 'dist/web')));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(ROOT, 'dist/web/index.html')));
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const requestId = id('req');
    if (error instanceof DomainError) return res.status(error.status).json({ code: error.code, message: error.message, retryable: false, requestId });
    if (error instanceof z.ZodError) return res.status(422).json({ code: 'INVALID_INPUT', message: error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; '), retryable: false, requestId });
    if (error instanceof SyntaxError) return res.status(400).json({ code: 'INVALID_JSON', message: 'Invalid JSON body.', retryable: false, requestId });
    if ((error as { status?: number })?.status === 413) return res.status(413).json({ code: 'PAYLOAD_LIMIT', message: 'Request body is too large.', requestId });
    console.error(`[${requestId}]`, error instanceof Error ? error.message : 'Unknown error');
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'The operation failed. Check the local controller output.', retryable: false, requestId });
  });
  return app;
}
