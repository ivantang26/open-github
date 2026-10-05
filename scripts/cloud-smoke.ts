import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { git } from '../packages/repositories/git';
try { process.loadEnvFile?.('.env'); } catch { /* Optional */ }
const base = process.env.CHANGEMESH_CLOUD_URL, secret = process.env.DEMO_UPLOAD_TOKEN;
if (!process.argv.includes('--confirm-spend')) throw new Error('This creates paid, disposable Cloudflare repositories. Add --confirm-spend after reviewing docs/cloud.md.');
if (!base || new URL(base).protocol !== 'https:' || !secret) throw new Error('Configure CHANGEMESH_CLOUD_URL and DEMO_UPLOAD_TOKEN.');
const request = async (operation: string, oid?: string) => {
  const response = await fetch(new URL('/api/internal/artifacts-smoke', base), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` }, body: JSON.stringify({ operation, ...(oid ? { oid } : {}) }), redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Cloud smoke ${operation} failed (${response.status}). No token is logged.`);
  return response.json() as Promise<{ remote: string; token: string; pinnedCommitFound?: boolean; file?: string }>;
};
const exec = promisify(execFile);
async function remoteGit(cwd: string, remote: string, token: string, args: string[]) {
  const url = new URL(remote);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.artifacts.cloudflare.net') || url.username || url.password || !url.pathname.startsWith('/git/changemesh-prototype-smoke/')) throw new Error('Untrusted Artifacts remote.');
  try {
    const { stdout } = await exec('git', ['-c', 'http.followRedirects=false', '-c', 'core.hooksPath=/dev/null', ...args, remote], { cwd, timeout: 30000, encoding: 'utf8', windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `http.${url.origin}${url.pathname}.extraHeader`, GIT_CONFIG_VALUE_0: `Authorization: Bearer ${token}` } });
    return stdout;
  } catch { throw new Error('Guarded remote Git operation failed (details redacted).'); }
}
const folder = await mkdtemp(path.join(tmpdir(), 'changemesh-cloud-smoke-'));
let created = false, cleanupOK = false;
try {
  const repo = await request('create'); created = true;
  await git(folder, 'init', '-b', 'main'); await writeFile(path.join(folder, 'README.md'), '# ChangeMesh disposable smoke fixture\n');
  await git(folder, 'add', '.'); await git(folder, 'commit', '-m', 'Initialize smoke fixture');
  const first = await git(folder, 'rev-parse', 'HEAD');
  // Put the remote before the refspec by using a configured temporary origin with no credential in its URL.
  await git(folder, 'remote', 'add', 'origin', repo.remote);
  const push = async (oid: string, expected?: string) => {
    // remoteGit adds the URL last; git accepts options/refspec before repository only when explicit --repo is used.
    const url = new URL(repo.remote);
    try { await exec('git', ['-c', 'http.followRedirects=false', 'push', ...(expected ? [`--force-with-lease=refs/heads/main:${expected}`] : []), repo.remote, `${oid}:refs/heads/main`], { cwd: folder, timeout: 30000, windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `http.${url.origin}${url.pathname}.extraHeader`, GIT_CONFIG_VALUE_0: `Authorization: Bearer ${repo.token}` } }); } catch { throw new Error('Remote push refused (details redacted).'); }
  };
  // Validate destination before sending its repository capability.
  await remoteGit(folder, repo.remote, repo.token, ['ls-remote']);
  await push(first);
  await request('fork', first);
  let pinned = false;
  for (let attempt = 0; attempt < 10; attempt++) { try { const r = await request('inspect', first); if (r.pinnedCommitFound && r.file?.includes('disposable')) { pinned = true; break; } } catch { /* bounded fork readiness retry */ } await new Promise(r => setTimeout(r, 2000)); }
  if (!pinned) throw new Error('Fork did not expose the pinned commit within the readiness window.');
  await git(folder, 'commit', '--allow-empty', '-m', 'Guarded successor'); const second = await git(folder, 'rev-parse', 'HEAD');
  await push(second, first);
  let refused = false; try { await push(first, first); } catch { refused = true; }
  if (!refused) throw new Error('SAFETY FAILURE: stale expected-value push was accepted.');
  const refs = await remoteGit(folder, repo.remote, repo.token, ['ls-remote']);
  if (!refs.includes(second)) throw new Error('Canonical head did not reconcile after guarded advancement.');
  console.log('PASS create, seed, fork, pinned read, guarded advancement, stale-head refusal, and head reconciliation.');
} finally {
  if (created) { try { await request('cleanup'); cleanupOK = true; } catch { console.error('CLEANUP REQUIRED: inspect the dedicated smoke namespace and retry the cleanup endpoint.'); } }
  await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  if (created && !cleanupOK) process.exitCode = 1;
}
