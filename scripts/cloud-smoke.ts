import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { git } from '../packages/repositories/git';
import { CloudClient, CloudHTTPError, assertArtifactsRemote, spendingApproval } from './lib/cloud-client';
import { sourceIdentity } from './lib/source';
import { reserveTrial } from './lib/spending';
try { process.loadEnvFile?.('.env'); } catch { /* Optional. */ }
if (!process.argv.includes('--confirm-spend')) throw new Error('This creates paid disposable Artifacts repositories. Review a finite spending approval, then pass --confirm-spend.');
const approval = await spendingApproval();
const client = new CloudClient(process.env.CHANGEMESH_CLOUD_URL || '');
const namespace = process.env.CHANGEMESH_ARTIFACTS_NAMESPACE || JSON.parse(await readFile('apps/cloud/wrangler.operator.jsonc', 'utf8')).artifacts[0].namespace;
const sessionId = crypto.randomUUID(), startedAt = new Date().toISOString();
await reserveTrial(approval, 'artifacts-smoke', `smoke-${sessionId}`);
const request = (operation: string, oid?: string) => client.request<{ remote: string; token: string; pinnedCommitFound?: boolean; file?: string }>('/api/internal/artifacts-smoke', { method: 'POST', internal: true, body: { operation, sessionId, ...(oid ? { oid } : {}) } });
const exec = promisify(execFile);
class GuardedGitError extends Error { constructor(public rejected: boolean) { super('Guarded Git failed. Remote details and credentials withheld.'); } }
async function remoteGit(cwd: string, remote: string, token: string, args: string[]) {
  const url = assertArtifactsRemote(remote, namespace);
  const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP,
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null', GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `http.${url.origin}${url.pathname}.extraHeader`, GIT_CONFIG_VALUE_0: `Authorization: Bearer ${token}` };
  try { return (await exec('git', ['-c', 'http.followRedirects=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd, timeout: 45000, maxBuffer: 100000, encoding: 'utf8', windowsHide: true, env })).stdout; }
  catch (e) { throw new GuardedGitError(/stale info|\[rejected\]|\[remote rejected\]/i.test(String((e as { stderr?: string }).stderr))); }
}
const folder = await mkdtemp(path.join(tmpdir(), 'changemesh-cloud-smoke-'));
let cleanupOK = false, attemptedCreate = false, failure: string | undefined;
const checks: string[] = [];
try {
  attemptedCreate = true; const repo = await request('create'); assertArtifactsRemote(repo.remote, namespace);
  await git(folder, 'init', '-b', 'main'); await writeFile(path.join(folder, 'README.md'), '# ChangeMesh disposable smoke fixture\n');
  await git(folder, 'add', '.'); await git(folder, 'commit', '-m', 'Initialize smoke fixture'); const first = await git(folder, 'rev-parse', 'HEAD');
  const push = (oid: string, expected: string) => remoteGit(folder, repo.remote, repo.token, ['push', `--force-with-lease=refs/heads/main:${expected}`, repo.remote, `${oid}:refs/heads/main`]);
  const head = async () => (await remoteGit(folder, repo.remote, repo.token, ['ls-remote', repo.remote, 'refs/heads/main'])).split(/\s/)[0];
  await push(first, ''); checks.push('Create and seed canonical Git repository');
  await request('fork', first); let pinned = false;
  for (let i = 0; i < 15; i++) { try { const r = await request('inspect', first); if (r.pinnedCommitFound && r.file?.includes('disposable')) { pinned = true; break; } } catch { /* Bounded asynchronous fork readiness. */ } await new Promise(r => setTimeout(r, 2000)); }
  if (!pinned) throw new Error('Fork did not expose the pinned commit within the bounded readiness window.'); checks.push('Fork exposes pinned object and source');
  await git(folder, 'commit', '--allow-empty', '-m', 'Guarded successor'); const second = await git(folder, 'rev-parse', 'HEAD');
  await push(second, first); if (await head() !== second) throw new Error('Remote head did not advance to the guarded successor.'); checks.push('Expected-head advancement observed remotely');
  let refused = false; try { await push(first, first); } catch (e) { if (e instanceof GuardedGitError && e.rejected) refused = true; else throw e; }
  if (!refused || await head() !== second) throw new Error('SAFETY FAILURE: stale expected-value push was not demonstrably rejected.'); checks.push('Stale expected head refused; remote main unchanged');
  const tree = await git(folder, 'rev-parse', 'HEAD^{tree}');
  const [left, right] = await Promise.all(['left', 'right'].map(label => git(folder, 'commit-tree', tree, '-p', second, '-m', `Concurrent ${label} publisher`)));
  const races = await Promise.allSettled([push(left, second), push(right, second)]);
  const winner = races.findIndex(r => r.status === 'fulfilled');
  if (races.filter(r => r.status === 'fulfilled').length !== 1 || races.some(r => r.status === 'rejected' && (!(r.reason instanceof GuardedGitError) || !r.reason.rejected)) || await head() !== [left, right][winner]) throw new Error('Concurrent publication did not produce exactly one verified winner.');
  checks.push('Concurrent expected-head publishers produce one winner');
  console.log('PASS create, seed, fork, pinned read, guarded advance, stale refusal, concurrent publication and reconciliation.');
} catch (e) { failure = (e as Error).message; console.error(failure); }
finally {
  if (attemptedCreate) {
    try { await request('cleanup'); cleanupOK = true; }
    catch (e) { if (e instanceof CloudHTTPError && [404, 409].includes(e.status)) cleanupOK = true; else console.error(`CLEANUP REQUIRED: retry cleanup with sessionId ${sessionId}; names remain retained by the operator endpoint.`); }
  }
  await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); await mkdir('release', { recursive: true });
  await writeFile('release/artifacts-smoke.json', JSON.stringify({ schemaVersion: 1, kind: 'remote-artifacts-smoke', passed: !failure && cleanupOK, startedAt, finishedAt: new Date().toISOString(), source: await sourceIdentity(), sessionId, namespace, checks, cleanupOK, failure, limitation: 'This checks disposable Artifacts smart-HTTP behavior, not the full coordinator/container workflow or real inference.' }, null, 2));
  if (failure || !cleanupOK) process.exitCode = 1;
}
