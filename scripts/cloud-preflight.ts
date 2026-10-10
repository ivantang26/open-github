import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { sourceIdentity } from './lib/source';
import { spendingApproval, cloudOrigin } from './lib/cloud-client';
try { process.loadEnvFile?.('.env'); } catch { /* Optional. */ }
const checks: { name: string; passed: boolean; detail: string }[] = [];
const check = async (name: string, fn: () => string | Promise<string>) => {
  try { checks.push({ name, passed: true, detail: await fn() }); }
  catch (e) { checks.push({ name, passed: false, detail: (e as Error).message }); }
};
await check('Node 24+', () => { if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Install Node 24+.'); return process.version; });
await check('Docker daemon', () => { try { return execFileSync('docker', ['version', '--format', '{{.Server.Version}}'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000 }).trim(); } catch { throw new Error('A running Docker engine on PATH is required for the real image build.'); } });
let config: Record<string, any> | undefined;
await check('Reviewed deployment config', async () => {
  try { config = JSON.parse(await readFile('apps/cloud/wrangler.operator.jsonc', 'utf8')); } catch { throw new Error('Run cloud:configure with actual resource IDs and Access settings.'); }
  if (!config?.account_id || config.d1_databases?.[0]?.database_id === '00000000-0000-0000-0000-000000000000' || /replace|configure/i.test(config.vars?.ACCESS_ISSUER || '') || !config.vars?.ACCESS_AUDIENCE) throw new Error('Deployment config still contains missing or placeholder bindings.');
  return 'Actual configured identifiers found; resource existence is not inferred.';
});
await check('Approved application origin', () => cloudOrigin(process.env.CHANGEMESH_CLOUD_URL || ''));
await check('Finite spending approval', async () => { const a = await spendingApproval(); if (config && a.accountId !== config.account_id) throw new Error('Approval account does not match deployment account.'); return 'Unexpired, origin-bound owner approval found. Currency limits require operator billing monitoring.'; });
await check('Wrangler authentication', () => {
  try {
    const result = execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'whoami', '--json', ...(config ? ['--account', config.account_id] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30000, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
    if (/not authenticated|not logged in/i.test(result)) throw new Error();
    return 'Wrangler reports an authenticated identity. Required entitlements still need the deployed exercise.';
  } catch { throw new Error('Run wrangler login or configure a scoped CLOUDFLARE_API_TOKEN for the approved account.'); }
});
await check('Operator API identity', () => { if (!process.env.CF_ACCESS_JWT) throw new Error('Obtain a current human Access session JWT for D1-member project operations. Service tokens alone do not supply the required email claim.'); return 'Access session supplied; signature/membership must be verified by the deployment.'; });
await mkdir('release', { recursive: true });
await writeFile('release/cloud-preflight.json', JSON.stringify({ schemaVersion: 1, recordedAt: new Date().toISOString(), source: await sourceIdentity(), kind: 'preflight-only', checks, passed: checks.every(c => c.passed), limitation: 'No container build, deployment, Git exercise or real model call is performed by preflight.' }, null, 2));
for (const c of checks) console.log(`${c.passed ? 'PASS' : 'BLOCKED'} ${c.name}: ${c.detail}`);
process.exitCode = checks.every(c => c.passed) ? 0 : 1;
