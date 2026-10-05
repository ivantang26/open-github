import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
try { process.loadEnvFile?.('.env'); } catch { /* Optional */ }
const root = path.resolve(process.env.CHANGEMESH_DATA_DIR || '.data');
console.log(`Will delete local demo repositories, evidence, and coordinator state at: ${root}`);
if (!process.argv.includes('--confirm-local')) throw new Error('Stop the controller, export anything you need, then add --confirm-local. No cloud resource will be touched.');
if (root !== path.resolve('.data') && !root.startsWith(path.resolve('.test-data') + path.sep)) throw new Error('Refusing a nonstandard data directory. Remove custom directories manually after reviewing their contents.');
try {
  const pid = Number(await readFile(path.join(root, 'controller.lock'), 'utf8'));
  try { process.kill(pid, 0); throw new Error('The controller is still running. Stop it before teardown.'); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error; }
} catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
await rm(root, { recursive: true, force: true, maxRetries: 5 });
console.log('Local demo data removed. No cloud resources were targeted.');
