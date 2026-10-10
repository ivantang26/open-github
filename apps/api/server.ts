import { mkdir, open, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { LocalWorkspace } from '../../packages/coordinator/workspace';
import { createApp } from './app';

try { process.loadEnvFile?.('.env'); } catch { /* Optional local configuration. */ }
const root = path.resolve(process.env.CHANGEMESH_DATA_DIR || '.data');
const lockPath = path.join(root, 'controller.lock');
await mkdir(root, { recursive: true });
try {
  const pid = Number(await readFile(lockPath, 'utf8'));
  try { process.kill(pid, 0); throw new Error(`Another controller (${pid}) owns ${root}`); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error; }
  await rm(lockPath);
} catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
const lock = await open(lockPath, 'wx');
await lock.writeFile(String(process.pid)); await lock.close();
const token = process.env.CHANGEMESH_OPERATOR_TOKEN;
const workspace = await new LocalWorkspace(root, { readOnly: process.env.CHANGEMESH_READ_ONLY === '1', authRequired: !!token, delay: process.env.CHANGEMESH_TEST_FAST === '1' ? 50 : undefined }).init();
const service = await workspace.get('relayboard');
const port = Number(process.env.PORT || 4310);
const server = createApp(service, token, workspace).listen(port, '127.0.0.1', () => {
  console.log(`ChangeMesh API: http://127.0.0.1:${port}`);
  console.log(`Mode: deterministic local fixture | Data: ${root}`);
  console.log('Run npm run dev for the web UI, or npm run build then npm start.');
});
let closing = false;
async function shutdown() {
  if (closing) return; closing = true;
  server.close(); await workspace.stop(); await rm(lockPath, { force: true }); process.exit(0);
}
process.on('SIGINT', () => { void shutdown(); });
process.on('SIGTERM', () => { void shutdown(); });
