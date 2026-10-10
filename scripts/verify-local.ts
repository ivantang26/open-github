import { mkdir, writeFile } from 'node:fs/promises';
import { runNpm } from './lib/process';
import { sourceIdentity } from './lib/source';
const startedAt = new Date().toISOString();
const checks: { name: string; args: string[]; passed: boolean; durationMs: number; log: string }[] = [];
await mkdir('release/logs', { recursive: true });
for (const [name, args] of [
  ['doctor', ['run', 'doctor']], ['typecheck', ['run', 'typecheck']], ['unit-tests', ['test']],
  ['build', ['run', 'build']], ['browser-tests', ['run', 'test:e2e']], ['worker-only-bundle', ['run', 'cloud:bundle']],
  ['dependency-audit', ['audit', '--registry=https://registry.npmjs.org']],
] as [string, string[]][]) {
  console.log(`\nChecking ${name}...`); const started = Date.now(); let log = '', passed = true;
  try { await runNpm(args, chunk => { process.stdout.write(chunk); log += chunk; }); } catch { passed = false; }
  const file = `release/logs/${name}.txt`; await writeFile(file, log.replace(/\x1b\[[0-9;]*m/g, ''));
  checks.push({ name, args, passed, durationMs: Date.now() - started, log: file });
}
const report = { schemaVersion: 1, kind: 'local-verification', startedAt, finishedAt: new Date().toISOString(), source: await sourceIdentity(), node: process.version, platform: process.platform, checks, passed: checks.every(c => c.passed), limitation: 'Local workflow and mocked-policy tests plus Worker compilation. No cloud execution, inference, independent human install, licensing approval or submission is inferred.' };
await writeFile('release/local-verification.json', JSON.stringify(report, null, 2));
console.log(`\n${report.passed ? 'PASS' : 'FAIL'} local verification; see release/local-verification.json and release/logs/.`);
if (!report.passed) process.exitCode = 1;
