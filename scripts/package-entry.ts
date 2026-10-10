import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import { implementationFiles, releaseBytes, sha256, sourceIdentity } from './lib/source';
try { process.loadEnvFile?.('.env'); } catch { /* Optional, never included in the archive. */ }
const final = process.argv.includes('--final'), source = await sourceIdentity();
const secrets = ['OPENAI_API_KEY', 'AZURE_OPENAI_API_KEY', 'CLOUDFLARE_API_TOKEN', 'CAPABILITY_SECRET', 'CF_ACCESS_JWT', 'CF_ACCESS_CLIENT_SECRET', 'DEMO_UPLOAD_TOKEN', 'CHANGEMESH_OPERATOR_TOKEN'].map(k => process.env[k]).filter((s): s is string => !!s && s.length >= 12);
if (final) {
  if (!process.env.CHANGEMESH_RELEASE_APPROVAL) throw new Error('Final packaging requires an explicit owner rights/eligibility/publication approval file. Draft packaging does not grant those rights.');
  z.object({ approvedBy: z.string().min(3), eligibilityConfirmed: z.literal(true), publicationRightsConfirmed: z.literal(true), licenseConfirmed: z.literal(true), publicSourceUrl: z.string().url(), demoVideoUrl: z.string().url(), approvedAt: z.string().datetime() }).strict().parse(JSON.parse(await readFile(process.env.CHANGEMESH_RELEASE_APPROVAL, 'utf8')));
  if (source.dirty !== false) throw new Error('A final entry must use a clean, committed source tree.');
  const recording = JSON.parse(await readFile('release/demo-recording.json', 'utf8'));
  if (!recording.passed || !recording.competitionLength || recording.durationSeconds < 300 || recording.durationSeconds > 600 || recording.source.implementationDigest !== source.implementationDigest || recording.sha256 !== sha256(await readFile('release/demo-local.webm'))) throw new Error('Final packaging requires a current, hash-matched 5–10 minute recording.');
  try { execFileSync('git', ['describe', '--tags', '--exact-match', 'HEAD'], { stdio: 'ignore' }); } catch { throw new Error('Tag the exact reviewed commit before final packaging.'); }
  const ledger = JSON.parse(await readFile('docs/release-evidence.json', 'utf8'));
  const pending = ledger.gates.filter((g: { id: string; status: string }) => g.status !== 'verified' && g.id !== 'tagged-demo-publication-submission');
  if (pending.length) throw new Error(`Final entry blocked by ${pending.length} evidence gates. Do not relabel mocks or unverified reports.`);
}
const verification = JSON.parse(await readFile('release/local-verification.json', 'utf8'));
if (!verification.passed || verification.source.implementationDigest !== source.implementationDigest) throw new Error('Run verify:local against the exact current source before packaging.');
const metadata = ['README.md', 'LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md', '.gitignore', '.gitattributes', '.env.example'];
const documentation = (await readdir('docs', { recursive: true, withFileTypes: true })).filter(e => e.isFile() && /\.(md|json|txt|png)$/.test(e.name) && !e.name.includes('.private.')).map(e => `${e.parentPath.replaceAll('\\', '/')}/${e.name}`);
const files = [...new Set([...await implementationFiles(), ...metadata, ...documentation])].sort();
const forbidden = /(^|\/)(?:node_modules|\.git|\.data|\.test-data|\.operator|release|\.wrangler)(\/|$)|\.env(?:\.|$)|\.dev\.vars|\.operator\.|\.docx$|_PRD\.md$/i;
const archive: Zippable = {}, manifest: { path: string; sha256: string; bytes: number }[] = [];
const fixedDate = new Date(1980, 0, 1);
for (const name of files) {
  if ((forbidden.test(name) && name !== '.env.example') || name.includes('..') || name.startsWith('/')) throw new Error(`Unreviewed path cannot enter the source archive: ${name}`);
  const bytes = await releaseBytes(name);
  if (secrets.some(secret => bytes.includes(Buffer.from(secret)))) throw new Error(`A configured secret was found in ${name}; refusing packaging without printing it.`);
  archive[`changemesh/${name}`] = [bytes, { mtime: fixedDate }]; manifest.push({ path: name, sha256: sha256(bytes), bytes: bytes.length });
}
const notice = `${final ? 'OWNER-APPROVED FINAL PACKAGE' : 'DRAFT - NOT APPROVED FOR PUBLIC DISTRIBUTION'}\n\nImplementation digest: ${source.implementationDigest}\nCommit: ${source.commit || 'unversioned'}\n\nRead README.md and docs/competition-entry.md. Licensing/eligibility approval, live/cloud evidence and human submission are not inferred from an archive. Supplied PRD documents, credentials, runtime state and operator configuration are excluded.\n`;
archive['changemesh/PACKAGE-STATUS.txt'] = [new TextEncoder().encode(notice), { mtime: fixedDate }];
archive['changemesh/SOURCE-MANIFEST.json'] = [new TextEncoder().encode(JSON.stringify({ schemaVersion: 1, stage: final ? 'final' : 'draft', source, files: manifest }, null, 2)), { mtime: fixedDate }];
await mkdir('release', { recursive: true });
const zip = zipSync(archive, { level: 9, mtime: fixedDate }), output = `release/changemesh-${final ? 'entry' : 'draft-source'}.zip`;
await writeFile(output, zip);
const extra: { path: string; sha256: string }[] = [];
for (const file of ['release/demo-local.webm', 'release/demo-recording.json', 'release/mesh-weave-comparison.png', 'release/routekit-reviewed.png']) {
  try { await access(file); extra.push({ path: file, sha256: sha256(await readFile(file)) }); } catch { /* Recording is explicitly absent, never invented. */ }
}
const report = { schemaVersion: 1, kind: 'entry-package', stage: final ? 'final' : 'draft', recordedAt: new Date().toISOString(), source, archive: output, sha256: sha256(zip), sourceFiles: files.length, bytes: zip.length, companionArtifacts: extra, excluded: ['PRD documents', 'credentials and .env', 'operator configuration', 'node_modules', 'private runtime state'], limitation: 'Packaging does not publish, prove eligibility, validate attestation truth, or submit an entry. Zip entries use normalized line endings and fixed timestamps.' };
await writeFile('release/package-manifest.json', JSON.stringify(report, null, 2));
console.log(`Created ${output} (${files.length} source files). ${final ? 'No upload or submission was performed.' : 'DRAFT only; external release gates remain open.'}`);
