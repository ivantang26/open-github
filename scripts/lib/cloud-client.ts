import { readFile } from 'node:fs/promises';
import { z } from 'zod';

export const approvalSchema = z.object({
  approvedBy: z.string().min(3), expiresAt: z.string().datetime(), origin: z.string().url(), accountId: z.string().regex(/^[a-f0-9]{32}$/),
  maxCloudUsd: z.number().positive().finite(), maxModelUsd: z.number().nonnegative().finite(), maxTrials: z.number().int().min(1).max(20),
  maxAttempts: z.number().int().min(3).max(128), tokenLimit: z.number().int().min(64000).max(1000000), model: z.string().max(100).optional(),
  totalTokenLimit: z.number().int().min(64000).max(20000000).optional(), maxUsdPerMillionTokens: z.number().positive().finite().optional(),
}).strict();
export type SpendingApproval = z.infer<typeof approvalSchema>;
export function cloudOrigin(raw: string) {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('Set CHANGEMESH_CLOUD_URL to the exact approved HTTPS application origin.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash || url.pathname !== '/' || !url.hostname.includes('.') || url.hostname === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) throw new Error('Configure an exact public HTTPS Cloudflare application origin, without credentials, paths or ports.');
  return url.origin;
}
export async function spendingApproval(env = process.env) {
  if (!env.CHANGEMESH_SPENDING_APPROVAL) throw new Error('Set CHANGEMESH_SPENDING_APPROVAL to an owner-reviewed approval JSON file. No default spending authorization exists.');
  const approval = approvalSchema.parse(JSON.parse(await readFile(env.CHANGEMESH_SPENDING_APPROVAL, 'utf8')));
  if (Date.parse(approval.expiresAt) <= Date.now()) throw new Error('Spending approval expired.');
  if (cloudOrigin(approval.origin) !== cloudOrigin(env.CHANGEMESH_CLOUD_URL || '')) throw new Error('Approval does not match the exact cloud origin.');
  return approval;
}
export function accessHeaders(env = process.env) {
  const headers = new Headers();
  if (!!env.CF_ACCESS_CLIENT_ID !== !!env.CF_ACCESS_CLIENT_SECRET) throw new Error('Configure both Access service-token values.');
  if (env.CF_ACCESS_CLIENT_ID && env.CF_ACCESS_CLIENT_SECRET) {
    headers.set('CF-Access-Client-Id', env.CF_ACCESS_CLIENT_ID); headers.set('CF-Access-Client-Secret', env.CF_ACCESS_CLIENT_SECRET);
  }
  if (env.CF_ACCESS_JWT) headers.set('Cookie', `CF_Authorization=${env.CF_ACCESS_JWT}`);
  return headers;
}
export class CloudHTTPError extends Error { constructor(public status: number, public code: string) { super(`Cloud request failed (${status}, ${code}). Response body withheld.`); } }
export class CloudClient {
  readonly origin: string;
  constructor(origin: string, private env = process.env, private send: typeof fetch = fetch) { this.origin = cloudOrigin(origin); }
  async request<T>(pathname: string, options: { method?: string; body?: unknown; key?: string; internal?: boolean; anonymous?: boolean } = {}): Promise<T> {
    if (!pathname.startsWith('/api/') || pathname.startsWith('//') || new URL(pathname, this.origin).origin !== this.origin) throw new Error('Only same-origin application API paths are permitted.');
    const headers = options.anonymous ? new Headers() : accessHeaders(this.env);
    if (options.body !== undefined) headers.set('Content-Type', 'application/json');
    if (options.key) headers.set('Idempotency-Key', options.key);
    if (options.internal) {
      if (!this.env.DEMO_UPLOAD_TOKEN || this.env.DEMO_UPLOAD_TOKEN.length < 32) throw new Error('A distinct operator upload token is required.');
      headers.set('Authorization', `Bearer ${this.env.DEMO_UPLOAD_TOKEN}`);
    }
    const response = await this.send(new URL(pathname, this.origin), { method: options.method || 'GET', headers, body: options.body === undefined ? undefined : JSON.stringify(options.body), redirect: options.anonymous ? 'manual' : 'error', signal: AbortSignal.timeout(180000) });
    if (!response.ok) {
      let code = 'HTTP_ERROR';
      try { const body = await response.json() as { code?: string }; if (/^[A-Z_]{1,80}$/.test(body.code || '')) code = body.code!; } catch { /* Never echo Access pages, credentials or provider bodies. */ }
      if (response.status >= 300 && response.status < 400) {
        try { const login = new URL(response.headers.get('location') || '', this.origin); if (login.protocol === 'https:' && login.hostname.endsWith('.cloudflareaccess.com')) code = 'ACCESS_REDIRECT'; } catch { /* Unknown redirects are not accepted as authorization evidence. */ }
      }
      throw new CloudHTTPError(response.status, code);
    }
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Expected API JSON; verify the Access policy without bypassing it.');
    return response.json() as Promise<T>;
  }
}
export function assertArtifactsRemote(remote: string, namespace: string) {
  if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(namespace)) throw new Error('Configure the reviewed Artifacts namespace.');
  const url = new URL(remote);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.artifacts.cloudflare.net') || url.username || url.password || url.port || url.search || url.hash || !url.pathname.startsWith(`/git/${namespace}/`) || url.pathname.slice(`/git/${namespace}/`.length).includes('/') || !url.pathname.slice(`/git/${namespace}/`.length)) throw new Error('Untrusted Artifacts repository destination.');
  return url;
}
