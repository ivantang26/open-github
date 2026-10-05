import express from 'express';
import { timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import { DomainError, id } from '../../packages/domain/guards';
import type { MeshService } from '../../packages/coordinator/service';
import { ROOT } from '../../packages/repositories/git';

export function createApp(service: MeshService, token?: string) {
  const app = express();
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
      const supplied = Buffer.from(req.get('authorization')?.replace(/^Bearer /, '') || '');
      const expected = Buffer.from(token);
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Enter the operator token in Settings.' });
    }
    next();
  };
  app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok', mode: 'deterministic', cloud: 'not-connected', liveModels: false }));
  app.get('/api/v1/demo', async (_req, res) => res.json({ ...await service.snapshot(), readOnly: true }));
  app.use('/api/v1/projects/:projectId', (req, res, next) => req.params.projectId === 'relayboard' ? next() : res.status(404).json({ code: 'NOT_FOUND', message: 'Project not found.' }));
  app.get('/api/v1/projects/relayboard', authenticate, async (_req, res) => res.json(await service.snapshot()));
  app.get('/api/v1/projects/relayboard/events', authenticate, async (req, res) => {
    const after = z.coerce.number().int().min(0).default(0).parse(req.query.after);
    const snapshot = await service.snapshot();
    res.json({ events: snapshot.events.filter(e => e.sequence > after).slice(0, 100), latestSequence: snapshot.events.at(-1)?.sequence || 0 });
  });
  app.get('/api/v1/projects/relayboard/export', authenticate, async (_req, res) => {
    res.set('Content-Disposition', 'attachment; filename="changemesh-run.json"').json({ ...await service.snapshot(), exportedAt: new Date().toISOString(), notice: 'Deterministic local execution. No live model or cloud execution is claimed.' });
  });
  app.get('/api/v1/projects/relayboard/files', authenticate, async (req, res) => {
    const name = z.enum(['src/export.ts', 'src/empty-state.ts', 'README.md', 'tickets.json']).parse(req.query.path);
    const snapshot = await service.snapshot();
    if (req.query.oid && req.query.oid !== snapshot.project.canonicalHead) throw new DomainError('CANDIDATE_STALE', 'Canonical head changed. Refresh the pinned file.', 409);
    res.json({ path: name, oid: snapshot.project.canonicalHead, content: await service.store.readPinned(snapshot.project.canonicalHead, name) });
  });
  let windowStart = Date.now(), writes = 0;
  app.post('/api/v1/projects/relayboard/commands', authenticate, async (req, res) => {
    if (Date.now() - windowStart > 60000) { windowStart = Date.now(); writes = 0; }
    if (++writes > 120) throw new DomainError('RATE_LIMIT', 'Too many commands. Wait a minute.', 429);
    const data = z.object({ command: z.string().max(80), input: z.unknown(), expectedVersion: z.number().int().min(1) }).strict().parse(req.body);
    const result = await service.command(data.command, data.input, req.get('idempotency-key') || '', data.expectedVersion, token ? 'Authenticated operator' : 'Local operator');
    res.json({ result, snapshot: await service.snapshot() });
  });
  app.use('/api', (_req, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'Endpoint not found.' }));
  app.use(express.static(path.join(ROOT, 'dist/web')));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(ROOT, 'dist/web/index.html')));
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const requestId = id('req');
    if (error instanceof DomainError) return res.status(error.status).json({ code: error.code, message: error.message, retryable: false, requestId });
    if (error instanceof z.ZodError) return res.status(422).json({ code: 'INVALID_INPUT', message: error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; '), retryable: false, requestId });
    if (error instanceof SyntaxError) return res.status(400).json({ code: 'INVALID_JSON', message: 'Invalid JSON body.', retryable: false, requestId });
    console.error(`[${requestId}]`, error instanceof Error ? error.message : 'Unknown error');
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'The operation failed. Check the local controller output.', retryable: false, requestId });
  });
  return app;
}
