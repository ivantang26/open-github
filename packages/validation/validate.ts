import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { digest, id, now } from '../domain/guards';
import type { Evidence, TaskKind } from '../domain/types';
import { git, GitStore, ROOT } from '../repositories/git';
import { executionInput, observe, describeProfile, validationCases } from './profile';
import { relayboard } from '../projects/catalog';
import type { ProjectProfile } from '../projects/profile';
const exec = promisify(execFile);
const harness = path.join(ROOT, 'packages/validation/harness.mjs');
export const profileDigest = async (profile: ProjectProfile = relayboard) => digest((await readFile(harness, 'utf8')).replace(/\r\n/g, '\n') + describeProfile(profile));
export async function validate(store: GitStore, source: string, oid: string, kinds: TaskKind[]): Promise<Evidence> {
  const folder = store.location(id('val'));
  await git(path.dirname(store.canonical), 'clone', '--no-hardlinks', '--no-checkout', source, folder);
  await git(folder, 'checkout', '--detach', oid); await git(folder, 'remote', 'remove', 'origin');
  const startedAt = now(), cases = validationCases(kinds, id('input'), store.profile), profileDescriptor = describeProfile(store.profile);
  let stdout = '', exitCode = 0;
  try {
    // Only trusted fixture/test code runs locally. VM instrumentation is NOT an OS sandbox.
    const result = await exec(process.execPath, ['--disable-warning=ExperimentalWarning', '--experimental-vm-modules', harness, folder, JSON.stringify(executionInput(cases))], {
      cwd: folder, timeout: 15000, maxBuffer: 256 * 1024, windowsHide: true,
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP } as unknown as NodeJS.ProcessEnv,
    }); stdout = result.stdout;
  } catch (error) { stdout = (error as { stdout?: string }).stdout || ''; exitCode = 1; }
  const checks = observe(cases, stdout); if (checks.some(c => !c.passed)) exitCode = 1;
  const payload = JSON.stringify({ checks, stdout, exitCode, oid, cases, profile: profileDescriptor });
  const evidence: Evidence = { id: id('ev'), candidateOid: oid, profileDigest: await profileDigest(store.profile),
    payloadDigest: digest(payload), checks, exitCode, startedAt, finishedAt: now(),
    runtime: `Node ${process.version} / local trusted fixture (not a sandbox)`, command: 'node --experimental-vm-modules protected-harness.mjs <exact-commit> <observation-inputs>' };
  await mkdir(path.join(store.root, 'evidence'), { recursive: true });
  await writeFile(path.join(store.root, 'evidence', `${evidence.id}.json`), payload); return evidence;
}
