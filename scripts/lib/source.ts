import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
const roots = ['apps', 'packages', 'scripts', 'tests', 'fixtures', '.github'];
const config = ['package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'vitest.config.ts', 'playwright.config.ts', 'Dockerfile.p0', '.dockerignore'];
export const sha256 = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex');
export async function implementationFiles() {
  const files: string[] = [];
  async function walk(dir: string) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name.includes('.operator.') || e.name === 'node_modules' || e.name === 'worker-configuration.d.ts') continue;
      const file = `${dir}/${e.name}`;
      if (e.isSymbolicLink()) throw new Error(`Symlink cannot enter the release: ${file}`);
      if (e.isDirectory()) await walk(file); else if (e.isFile()) files.push(file);
    }
  }
  for (const root of roots) await walk(root);
  return [...files, ...config].sort();
}
export async function releaseBytes(file: string) {
  const bytes = await readFile(file);
  return /\.(?:ts|tsx|mjs|json|jsonc|md|txt|css|html|svg|yml|yaml)$/.test(file) || !path.extname(file) || file.endsWith('.example') || file === 'Dockerfile.p0'
    ? Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n')) : bytes;
}
export async function sourceIdentity() {
  const files = await implementationFiles();
  const entries = await Promise.all(files.map(async file => ({ path: file, sha256: sha256(await releaseBytes(file)) })));
  let commit: string | null = null, dirty: boolean | null = null;
  try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); dirty = !!execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* An extracted source archive can still be verified by content digest. */ }
  return { commit, dirty, implementationDigest: sha256(JSON.stringify(entries)), files: entries };
}
export function safeOutput(file: string, root = 'release') {
  const base = path.resolve(root), resolved = path.resolve(file);
  if (resolved !== base && !resolved.startsWith(`${base}${path.sep}`)) throw new Error(`Output must stay under ${root}/.`);
  return resolved;
}
