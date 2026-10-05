import { z } from 'zod';
import { DomainError, id } from '../domain/guards';
import { authorize, verifyAccess, verifyCapability, type Membership } from '../domain/security';
import type { P0Bindings } from './bindings';

async function parseBody(request: Request) {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new DomainError('INVALID_CONTENT_TYPE', 'JSON required.', 415);
  const origin = request.headers.get('origin'); if (origin && origin !== new URL(request.url).origin) throw new DomainError('FORBIDDEN', 'Cross-origin writes are forbidden.', 403);
  const reader = request.body?.getReader(); if (!reader) throw new DomainError('INVALID_INPUT', 'Body required.', 422);
  let length = 0, text = ''; const decoder = new TextDecoder();
  while (true) { const { value, done } = await reader.read(); if (done) break; length += value.byteLength; if (length > 128000) { await reader.cancel(); throw new DomainError('PAYLOAD_LIMIT', 'Payload too large.', 413); } text += decoder.decode(value, { stream: true }); }
  return JSON.parse(text + decoder.decode());
}
export async function competitionAPI(request: Request, env: P0Bindings): Promise<Response> {
  const url = new URL(request.url), pathname = url.pathname;
  const project = env.PROJECTS.getByName(`${env.WORKSPACE_ID}:relayboard`);
  const invoke = (route: string, packet: object) => project.fetch(new Request(`https://coordinator${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(packet) }));
  try {
    if (pathname === '/api/v1/health') return Response.json({ status: 'ok', environment: 'cloud', mode: env.EXECUTION_MODE || 'deterministic', enabled: env.EXECUTION_ENABLED === 'true', liveModels: env.EXECUTION_MODE === 'live' });
    const callback = pathname.match(/^\/api\/v1\/attempts\/(att_[a-f0-9]{16})\/(heartbeat|checkpoints|candidates)$/);
    if (callback && request.method === 'POST') {
      const operation = callback[2] === 'heartbeat' ? 'heartbeat' : callback[2] === 'checkpoints' ? 'checkpoint' : 'candidate';
      const claims = await verifyCapability(env.CAPABILITY_SECRET, request.headers.get('authorization')?.replace(/^Bearer /, '') || '', { workspaceId: env.WORKSPACE_ID, projectId: 'relayboard', attemptId: callback[1] }, operation);
      return invoke('/callback', { attemptId: callback[1], generation: claims.generation, operation, input: await parseBody(request), key: request.headers.get('idempotency-key') });
    }
    let identity: { email: string; sub: string };
    try { identity = await verifyAccess(request.headers.get('cf-access-jwt-assertion') || '', env.ACCESS_ISSUER, env.ACCESS_AUDIENCE); }
    catch { throw new DomainError('UNAUTHORIZED', 'A valid Cloudflare Access identity is required.', 401); }
    const record = await env.MEMBERS.prepare('SELECT role FROM memberships WHERE workspace_id = ? AND project_id = ? AND lower(email) = ? AND enabled = 1').bind(env.WORKSPACE_ID, 'relayboard', identity.email.toLowerCase()).first<{ role: Membership['role'] }>();
    const member = record ? { workspaceId: env.WORKSPACE_ID, projectId: 'relayboard', email: identity.email, role: record.role } : undefined;
    authorize(member, env.WORKSPACE_ID, 'relayboard');
    if (pathname === '/api/v1/projects' && request.method === 'POST') {
      z.object({ template: z.literal('relayboard') }).strict().parse(await parseBody(request));
      return invoke('/provision', { member, key: request.headers.get('idempotency-key') });
    }
    if (pathname === '/api/v1/projects/relayboard' && request.method === 'GET') return invoke('/snapshot', { member });
    if (pathname === '/api/v1/projects/relayboard/files' && request.method === 'GET') return invoke('/files', { member, name: url.searchParams.get('path'), expectedOid: url.searchParams.get('oid') });
    if (pathname === '/api/v1/projects/relayboard/export' && request.method === 'GET') { const response = await invoke('/snapshot', { member }); return new Response(response.body, { status: response.status, headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="changemesh-cloud-run.json"', 'Cache-Control': 'no-store' } }); }
    if (pathname === '/api/v1/projects/relayboard/events' && request.method === 'GET') {
      const after = z.coerce.number().int().min(0).parse(url.searchParams.get('after') || '0'); const response = await invoke('/snapshot', { member });
      if (!response.ok) return response; const snapshot = await response.json() as { events: { sequence: number }[] };
      return Response.json({ events: snapshot.events.filter(e => e.sequence > after).slice(0, 100), latestSequence: snapshot.events.at(-1)?.sequence || 0 });
    }
    const capability = pathname.match(/^\/api\/v1\/attempts\/(att_[a-f0-9]{16})\/capability$/);
    if (capability && request.method === 'POST') { await parseBody(request); return invoke('/capability', { member, attemptId: capability[1] }); }
    if (request.method === 'POST') {
      const data = await parseBody(request);
      if (pathname === '/api/v1/projects/relayboard/commands') {
        const parsed = z.object({ command: z.string().max(80), input: z.unknown(), expectedVersion: z.number().int().positive() }).strict().parse(data);
        return invoke('/commands', { member, ...parsed, version: parsed.expectedVersion, key: request.headers.get('idempotency-key') });
      }
      const aliases: Record<string, string> = { '/api/v1/projects/relayboard/runs': 'run.start', '/api/v1/projects/relayboard/contracts': 'contract.save', '/api/v1/contracts/contract_relayboard/tasks': 'task.create' };
      const review = pathname.match(/^\/api\/v1\/reviews\/(int_[a-f0-9]{16})\/decisions$/), publish = pathname.match(/^\/api\/v1\/integrations\/(int_[a-f0-9]{16})\/publish$/);
      const command = aliases[pathname] || (review ? 'review.decide' : publish ? 'integration.publish' : undefined);
      if (command) { const parsed = z.object({ expectedVersion: z.number().int().positive(), input: z.record(z.unknown()) }).strict().parse(data); return invoke('/commands', { member, command, version: parsed.expectedVersion, key: request.headers.get('idempotency-key'), input: { ...parsed.input, ...(review || publish ? { integrationId: (review || publish)![1] } : {}) } }); }
    }
    throw new DomainError('NOT_FOUND', 'Resource not found.', 404);
  } catch (error) {
    return Response.json({ code: error instanceof DomainError ? error.code : 'INVALID_REQUEST', message: error instanceof DomainError ? error.message : 'Invalid input or authorization.', requestId: id('req'), retryable: false }, { status: error instanceof DomainError ? error.status : 422, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
}
