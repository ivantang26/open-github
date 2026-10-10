import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { routekit } from '../packages/projects/catalog';
import { executionInput, observe, validationCases } from '../packages/validation/profile';
import { sourceIdentity } from './lib/source';
const exec = promisify(execFile), startedAt = new Date().toISOString();
const tag = `changemesh-local-check:${Date.now()}`;
let root: string | undefined, failure: string | undefined, localImageId: string | undefined;
let checks: ReturnType<typeof observe> = [];
try {
  try { await exec('docker', ['info'], { timeout: 15000 }); } catch { throw new Error('Docker engine unavailable. A Worker-only dry-run cannot replace this check.'); }
  console.log('Building the real, digest-based Linux/amd64 image. No Cloudflare deployment or provider call.');
  await exec('docker', ['build', '--platform', 'linux/amd64', '--pull', '-f', 'Dockerfile.p0', '-t', tag, '.'], { timeout: 10 * 60000, maxBuffer: 4 * 1024 * 1024 });
  localImageId = (await exec('docker', ['image', 'inspect', tag, '--format', '{{.Id}}'], { timeout: 15000 })).stdout.trim();
  root = await mkdtemp(path.join(tmpdir(), 'changemesh-container-check-'));
  const files: Record<string, string> = Object.assign({}, routekit.files, ...routekit.tasks.map(t => t.patch), routekit.fixtureResolution!.files);
  for (const [file, text] of Object.entries(files)) { await mkdir(path.dirname(path.join(root, file)), { recursive: true }); await writeFile(path.join(root, file), text); }
  const cases = validationCases(routekit.tasks.map(t => t.kind), 'container-check-nonce', routekit);
  const result = await exec('docker', ['run', '--rm', '--network=none', '--read-only', '--user=1000:1000', '--cap-drop=ALL', '--security-opt=no-new-privileges', '--pids-limit=64', '--memory=256m', '--cpus=1', '--mount', `type=bind,source=${root},target=/workspace,readonly`, tag, 'node', '--permission', '--experimental-vm-modules', '--allow-fs-read=/workspace', '--allow-fs-read=/opt/changemesh', '/opt/changemesh/harness.mjs', '/workspace', JSON.stringify(executionInput(cases))], { timeout: 45000, maxBuffer: 100000 });
  checks = observe(cases, result.stdout); if (!checks.every(c => c.passed) || checks.length !== cases.length) throw new Error('The real container did not pass the controller-owned RouteKit checks.');
  console.log(`PASS real image execution: ${checks.length} checks; local image ID ${localImageId}`);
} catch (e) { failure = (e as Error).message; console.error(failure); }
finally {
  if (root) await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  await mkdir('release', { recursive: true });
  await writeFile('release/container-check.json', JSON.stringify({ schemaVersion: 1, kind: 'local-container-check', passed: !failure, startedAt, finishedAt: new Date().toISOString(), source: await sourceIdentity(), localImageId, tag, checks, failure, limitation: 'Local Docker execution is not Cloudflare execution or a complete security audit. Local config image IDs and registry manifest digests are different identities. The built tagged image is retained locally.' }, null, 2));
  if (failure) process.exitCode = 1;
}
