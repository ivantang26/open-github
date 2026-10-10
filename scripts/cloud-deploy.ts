import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { runNode, runNpm } from './lib/process';
import { spendingApproval } from './lib/cloud-client';
import { sourceIdentity, sha256 } from './lib/source';
try { process.loadEnvFile?.('.env'); } catch { /* Optional. */ }
if (!process.argv.includes('--confirm-spend')) throw new Error('Deployment can incur charges. Review a finite spending approval, then pass --confirm-spend.');
const approval = await spendingApproval();
const file = 'apps/cloud/wrangler.operator.jsonc';
const config = JSON.parse(await readFile(file, 'utf8'));
if (config.account_id !== approval.accountId || config.d1_databases?.[0]?.database_id === '00000000-0000-0000-0000-000000000000' || /replace|configure/i.test(config.vars?.ACCESS_ISSUER || 'replace')) throw new Error('Run cloud:configure with the actual approved account/resources.');
if (config.vars.EXECUTION_MODE === 'live' && (config.vars.OPENAI_MODEL !== approval.model || Number(config.vars.LIVE_TOKEN_LIMIT) > approval.tokenLimit || approval.maxModelUsd <= 0)) throw new Error('Live deployment exceeds or differs from the approved model envelope.');
try { execFileSync('docker', ['info'], { stdio: 'ignore', timeout: 15000 }); } catch { throw new Error('A running Docker engine is required. No Worker-only fallback is permitted for deployment.'); }
await runNpm(['run', 'build']); await runNpm(['run', 'cloud:typecheck']);
const source = await sourceIdentity();
config.vars.SOURCE_COMMIT = source.commit || 'unversioned-source-archive'; config.vars.SOURCE_DIGEST = source.implementationDigest;
await writeFile(file, JSON.stringify(config, null, 2) + '\n');
await mkdir('release', { recursive: true });
const startedAt = new Date().toISOString();
await runNode('node_modules/wrangler/bin/wrangler.js', ['deploy', '--config', file], { env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
await writeFile('release/deployment.json', JSON.stringify({ schemaVersion: 1, kind: 'deployment-command', startedAt, finishedAt: new Date().toISOString(), source, configurationDigest: sha256(JSON.stringify(config)), executionEnabled: config.vars.EXECUTION_ENABLED === 'true', mode: config.vars.EXECUTION_MODE, limitation: 'A successful deploy is not execution, isolation, concurrency, or recovery evidence. Run the authenticated cloud exercise next.' }, null, 2));
console.log('Deployment command completed. Inspect the deployed image/version and run cloud:exercise; release gates remain evidence-driven.');
