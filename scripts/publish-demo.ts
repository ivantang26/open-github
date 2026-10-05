export {};
try { process.loadEnvFile?.('.env'); } catch { /* Optional */ }
const remote = process.env.CHANGEMESH_CLOUD_URL, secret = process.env.DEMO_UPLOAD_TOKEN;
if (!remote || new URL(remote).protocol !== 'https:' || !secret) throw new Error('Set CHANGEMESH_CLOUD_URL (HTTPS) and DEMO_UPLOAD_TOKEN.');
if (!process.argv.includes('--confirm-public')) throw new Error('This deliberately makes your fixture snapshot and four source files public. Review it first, then add --confirm-public.');
const local = `http://127.0.0.1:${process.env.PORT || 4310}/api/v1/projects/relayboard`;
const headers = process.env.CHANGEMESH_OPERATOR_TOKEN ? { Authorization: `Bearer ${process.env.CHANGEMESH_OPERATOR_TOKEN}` } : undefined;
async function get(url: string) { const r = await fetch(url, { headers, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('Local snapshot read failed.'); return r.json(); }
const snapshot = await get(local);
const files = Object.fromEntries(await Promise.all(['src/export.ts', 'src/empty-state.ts', 'README.md', 'tickets.json'].map(async name => {
  const file = await get(`${local}/files?path=${encodeURIComponent(name)}`);
  if (file.oid !== snapshot.project.canonicalHead) throw new Error('Canonical head changed during export. Retry against a stable snapshot.');
  return [name, file.content];
})));
const response = await fetch(new URL('/api/internal/publish-demo', remote), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` }, body: JSON.stringify({ snapshot, files }), redirect: 'error', signal: AbortSignal.timeout(30000) });
if (!response.ok) throw new Error(`Public demo upload failed (${response.status}).`);
console.log('Public read-only snapshot uploaded. This is replay data, not cloud or live-model execution.');
