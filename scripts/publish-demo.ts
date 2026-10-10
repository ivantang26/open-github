import { CloudClient } from './lib/cloud-client';
import { projectIdSchema } from '../packages/projects/profile';
import type { Snapshot } from '../packages/domain/types';
try { process.loadEnvFile?.('.env'); } catch { /* Optional. */ }
if (!process.argv.includes('--confirm-public')) throw new Error('Review publication rights and the complete snapshot/profile file set first. --confirm-public deliberately exposes those records.');
const index = process.argv.indexOf('--project'), projectId = projectIdSchema.parse(index < 0 ? 'relayboard' : process.argv[index + 1]);
const port = Number(process.env.PORT || 4310); if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid loopback port.');
const local = `http://127.0.0.1:${port}/api/v1/projects/${projectId}`;
const headers = process.env.CHANGEMESH_OPERATOR_TOKEN ? { Authorization: `Bearer ${process.env.CHANGEMESH_OPERATOR_TOKEN}` } : undefined;
async function get<T>(url: string): Promise<T> { const r = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(`Local snapshot read failed (${r.status}).`); return r.json() as Promise<T>; }
const snapshot = await get<Snapshot>(local);
if (!snapshot.project.profile || !snapshot.receipts.length) throw new Error('Publish a complete reviewed profile workflow locally before exporting a demo.');
const files = Object.fromEntries(await Promise.all(snapshot.project.profile.files.map(async name => {
  const file = await get<{ oid: string; content: string }>(`${local}/files?path=${encodeURIComponent(name)}&oid=${snapshot.project.canonicalHead}`);
  if (file.oid !== snapshot.project.canonicalHead) throw new Error('Canonical head changed during export. Retry a stable snapshot.');
  return [name, file.content];
})));
const serialized = JSON.stringify({ snapshot, files });
const secrets = ['OPENAI_API_KEY', 'CLOUDFLARE_API_TOKEN', 'DEMO_UPLOAD_TOKEN', 'CF_ACCESS_JWT', 'CF_ACCESS_CLIENT_SECRET', 'CHANGEMESH_OPERATOR_TOKEN'].map(k => process.env[k]).filter((v): v is string => !!v && v.length >= 8);
if (secrets.some(secret => serialized.includes(secret))) throw new Error('Export contains a configured secret. Refusing publication; no credential is logged.');
const client = new CloudClient(process.env.CHANGEMESH_CLOUD_URL || '');
await client.request('/api/internal/publish-demo', { method: 'POST', internal: true, body: JSON.parse(serialized) });
console.log(`Read-only replay uploaded: ${client.origin}/demo?project=${projectId}`);
console.log('Replay is never cloud/live execution evidence. No model, repository or container was started.');
