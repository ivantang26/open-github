import { createRemoteJWKSet, jwtVerify, SignJWT, type JWTVerifyGetKey } from 'jose';
import { DomainError } from './guards';
import { z } from 'zod';

export type Role = 'owner' | 'builder' | 'reviewer' | 'viewer';
export interface Membership { workspaceId: string; projectId: string; email: string; role: Role }
export function authorize(member: Membership | undefined, workspaceId: string, projectId: string, command?: string) {
  if (!member || member.workspaceId !== workspaceId || member.projectId !== projectId) throw new DomainError('NOT_FOUND', 'Project not found.', 404);
  if (!['owner', 'builder', 'reviewer', 'viewer'].includes(member.role)) throw new DomainError('FORBIDDEN', 'Invalid membership role.', 403);
  const review = command?.startsWith('review.') || command === 'integration.publish';
  const owner = command?.startsWith('policy.') || command === 'project.cleanup' || command === 'publication.reconcile' || command === 'contract.supersede' || command?.startsWith('verification.');
  if (command && (member.role === 'viewer' || (owner && member.role !== 'owner') || (review && !['owner', 'reviewer'].includes(member.role)) || (!review && !owner && command !== 'coordination.post' && member.role === 'reviewer'))) throw new DomainError('FORBIDDEN', 'Your role cannot perform this command.', 403);
  return member;
}
const keyCache = new Map<string, JWTVerifyGetKey>();
export async function verifyAccess(token: string, issuer: string, audience: string, key?: JWTVerifyGetKey) {
  const url = new URL(issuer);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.cloudflareaccess.com') || url.pathname !== '/') throw new DomainError('AUTH_CONFIGURATION', 'A fixed Cloudflare Access team issuer is required.', 503);
  let getKey = key || keyCache.get(issuer);
  if (!getKey) { getKey = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer)); keyCache.set(issuer, getKey); }
  const { payload } = await jwtVerify(token, getKey, { issuer: issuer.replace(/\/$/, ''), audience, algorithms: ['RS256'], requiredClaims: ['exp', 'sub', 'email'] });
  return z.object({ sub: z.string().min(1), email: z.string().email() }).parse(payload);
}
const capabilitySchema = z.object({ workspaceId: z.string(), projectId: z.string(), attemptId: z.string(), generation: z.number().int().positive(), operations: z.array(z.enum(['heartbeat', 'checkpoint', 'candidate'])) });
export type AttemptCapability = z.infer<typeof capabilitySchema>;
export async function mintCapability(secret: string, value: AttemptCapability) {
  if (secret.length < 32) throw new DomainError('AUTH_CONFIGURATION', 'Capability signing key must be at least 32 characters.', 503);
  return new SignJWT(capabilitySchema.parse(value)).setProtectedHeader({ alg: 'HS256' }).setIssuer('changemesh').setAudience('attempt-callback').setIssuedAt().setExpirationTime('10m').sign(new TextEncoder().encode(secret));
}
export async function verifyCapability(secret: string, token: string, scope: Pick<AttemptCapability, 'workspaceId' | 'projectId' | 'attemptId'>, operation: AttemptCapability['operations'][number]) {
  if (!secret || secret.length < 32) throw new DomainError('AUTH_CONFIGURATION', 'A capability signing key is required.', 503);
  const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { issuer: 'changemesh', audience: 'attempt-callback', algorithms: ['HS256'], requiredClaims: ['exp'] });
  const claims = capabilitySchema.parse(payload);
  if (claims.workspaceId !== scope.workspaceId || claims.projectId !== scope.projectId || claims.attemptId !== scope.attemptId || !claims.operations.includes(operation)) throw new DomainError('FORBIDDEN', 'Attempt capability does not authorize this callback.', 403);
  return claims;
}
export function redacted<T>(value: T, secrets: string[] = []): T {
  let text = JSON.stringify(value);
  for (const secret of secrets.filter(s => s.length >= 8)) text = text.split(secret).join('[REDACTED]');
  text = text.replace(/\b(?:sk-[a-zA-Z0-9_-]{12,}|art_v1_[a-f0-9]{40}(?:\?expires=\d+)?)/g, '[REDACTED]');
  return JSON.parse(text);
}
export interface GitGrant {
  remote: string; repoName: string; scope: 'read' | 'write'; expiresAt: number;
  attemptId?: string; generation?: number; operationId?: string; role: 'attempt' | 'builder' | 'validator' | 'publisher' | 'provisioner';
}
export function allowedGitRequest(request: Request, grant: GitGrant, time = Date.now()) {
  const target = new URL(grant.remote), url = new URL(request.url);
  if (grant.expiresAt <= time || target.protocol !== 'https:' || !target.hostname.endsWith('.artifacts.cloudflare.net') || url.origin !== target.origin || url.username || url.password) return false;
  const service = grant.scope === 'write' ? ['git-upload-pack', 'git-receive-pack'] : ['git-upload-pack'];
  return service.some(s => (request.method === 'GET' && url.pathname === `${target.pathname}/info/refs` && url.search === `?service=${s}`) || (request.method === 'POST' && url.pathname === `${target.pathname}/${s}` && !url.search));
}
