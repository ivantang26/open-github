import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
export async function localApp(port: number, data = `.test-data/tool-${Date.now()}`, fast = true) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || !path.resolve(data).startsWith(path.resolve('.test-data') + path.sep)) throw new Error('Local tooling requires a dedicated .test-data directory and a non-privileged loopback port.');
  await mkdir(data, { recursive: true });
  const instanceId = crypto.randomUUID();
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/server.ts'], { env: { ...process.env, PORT: String(port), CHANGEMESH_INSTANCE_ID: instanceId, CHANGEMESH_DATA_DIR: data, CHANGEMESH_TEST_FAST: fast ? '1' : '', CHANGEMESH_READ_ONLY: '0', CHANGEMESH_OPERATOR_TOKEN: '' }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let tail = ''; child.stdout.on('data', b => { tail = (tail + b).slice(-3000); }); child.stderr.on('data', b => { tail = (tail + b).slice(-3000); });
  let spawnError: Error | undefined; child.on('error', e => { spawnError = e; });
  const stop = async () => { if (child.exitCode !== null) return; const exited = new Promise<void>(resolve => child.once('exit', () => resolve())); child.kill('SIGTERM'); await exited; };
  const origin = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; i < 100; i++) {
      if (spawnError || child.exitCode !== null) throw new Error('Dedicated local controller could not start. Check the port and prerequisites.');
      try { const r = await fetch(`${origin}/api/v1/health`, { signal: AbortSignal.timeout(1000) }); if (r.ok && (await r.json() as { instanceId?: string }).instanceId === instanceId) return { origin, stop, data }; } catch { /* Startup is bounded. */ }
      await new Promise(r => setTimeout(r, 100));
    }
    throw new Error('Dedicated local controller startup timed out.');
  } catch (error) { await stop(); throw error; }
}
