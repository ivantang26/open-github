import { mkdtemp, readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { sha256 } from './lib/source';
const input = 'release/changemesh-draft-source.zip', bytes = await readFile(input), root = await mkdtemp(path.join(tmpdir(), 'changemesh-clean-install-'));
const startedAt = new Date().toISOString(), checks: { name: string; passed: boolean }[] = [];
let log = '', failure: string | undefined;
try {
  for (const [name, content] of Object.entries(unzipSync(bytes))) {
    if (name.includes('..') || !name.startsWith('changemesh/') || name.includes('\\')) throw new Error('Unsafe archive entry.');
    const file = path.join(root, name); await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, content);
  }
  const cwd = path.join(root, 'changemesh');
  for (const [name, args] of [['install', ['ci', '--no-fund']], ['build', ['run', 'build']], ['tests', ['test']]] as [string, string[]][]) {
    console.log(`Fresh extracted source: ${name}`);
    const passed = await new Promise<boolean>((resolve, reject) => {
      if (!process.env.npm_execpath) return reject(new Error('Run this via npm.'));
      const child = spawn(process.execPath, [process.env.npm_execpath, ...args], { cwd, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
      child.stdout.on('data', b => { process.stdout.write(b); log += b; }); child.stderr.on('data', b => { process.stderr.write(b); log += b; });
      child.on('error', reject); child.on('exit', code => resolve(code === 0));
    });
    checks.push({ name, passed }); if (!passed) throw new Error(`Extracted-source ${name} failed.`);
  }
} catch (e) { failure = (e as Error).message; }
finally {
  await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  await mkdir('release/logs', { recursive: true }); await writeFile('release/logs/clean-install.txt', log.replace(/\x1b\[[0-9;]*m/g, ''));
  await writeFile('release/clean-install.json', JSON.stringify({ schemaVersion: 1, kind: 'same-machine-clean-extraction', passed: !failure, archive: input, archiveDigest: sha256(bytes), startedAt, finishedAt: new Date().toISOString(), node: process.version, platform: process.platform, checks, failure, limitation: 'Fresh directory and node_modules, same machine/OS/runtime/npm cache. Not an independent person, machine, or deployed-cloud verification.' }, null, 2));
  if (failure) { console.error(failure); process.exitCode = 1; }
}
