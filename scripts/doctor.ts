import { execFileSync } from 'node:child_process';
import { access } from 'node:fs/promises';
import path from 'node:path';
try { process.loadEnvFile?.('.env'); } catch { /* Optional */ }
let failures = 0;
function check(name: string, ok: boolean, detail: string) { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${detail}`); if (!ok) failures++; }
check('Node.js', Number(process.versions.node.split('.')[0]) >= 24, `${process.version}; Node 24+ required for native TypeScript fixture execution`);
try { check('Git', true, execFileSync('git', ['--version'], { encoding: 'utf8' }).trim()); } catch { check('Git', false, 'Install Git and add it to PATH'); }
for (const file of ['fixtures/relayboard/src/export.ts', 'packages/validation/harness.mjs', 'node_modules/tsx/package.json']) {
  try { await access(path.resolve(file)); check(file, true, 'present'); } catch { check(file, false, 'missing'); }
}
try {
  const health = await fetch(`http://127.0.0.1:${process.env.PORT || 4310}/api/v1/health`, { signal: AbortSignal.timeout(2000) }).then(r => r.json()) as { mode: string };
  console.log(`INFO  Local controller: running in ${health.mode} mode`);
} catch { console.log('INFO  Local controller is not running. Start it with npm run dev.'); }
console.log('\nExecution mode: deterministic local fixture. No Docker or provider key is needed.');
console.log('Cloudflare execution and live adapter: implemented but NOT REMOTELY VERIFIED. Local mode is NOT a sandbox.');
try { console.log(`INFO  Docker: ${execFileSync('docker', ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()} (daemon/image not tested)`); } catch { console.log('INFO  Docker unavailable; cloud container build is blocked. Local mode remains usable.'); }
for (const name of ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN', 'OPENAI_API_KEY', 'DEMO_UPLOAD_TOKEN']) console.log(`INFO  ${name}: ${process.env[name] ? 'present (redacted; not tested)' : 'not configured'}`);
console.log('\nA passing doctor checks local prerequisites only. Run npm test and npm run test:e2e for observed behavior.');
process.exitCode = failures ? 1 : 0;
