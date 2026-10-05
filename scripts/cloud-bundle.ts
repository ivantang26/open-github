// Worker-only bundle check. It deliberately does NOT claim to build or verify the container image.
import { readFile, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
const config = JSON.parse(await readFile('apps/cloud/wrangler.jsonc', 'utf8'));
delete config.containers;
config.name = 'changemesh-worker-bundle-check-only';
const temp = 'apps/cloud/.bundle-check.json';
await writeFile(temp, JSON.stringify(config, null, 2));
try {
  const code = await new Promise<number>(resolve => {
    const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--dry-run', '--config', temp, '--outdir', '../../dist/cloud'], { stdio: 'inherit' });
    child.on('exit', code => resolve(code || 0));
  });
  process.exitCode = code;
  console.log('Worker-only bundle check. Containers omitted only from this temporary dry-run config; no deployment or sandbox verification occurred.');
} finally { await rm(temp, { force: true }); }
