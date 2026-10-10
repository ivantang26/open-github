import { readFile, access } from 'node:fs/promises';
import { z } from 'zod';
import { sourceIdentity } from './lib/source';
const schema = z.object({ schemaVersion: z.literal(1), gates: z.array(z.object({ id: z.string(), status: z.enum(['verified', 'blocked', 'unverified']), reason: z.string(), evidence: z.array(z.string()) })) });
const manifest = schema.parse(JSON.parse(await readFile('docs/release-evidence.json', 'utf8'))), source = await sourceIdentity();
let blocked = 0;
for (const gate of manifest.gates) {
  if (gate.status !== 'verified') { blocked++; console.log(`OPEN ${gate.id}: ${gate.reason}`); continue; }
  if (!gate.evidence.length) throw new Error(`${gate.id} has no evidence reference.`);
  let stale = false;
  for (const file of gate.evidence) {
    await access(file);
    if (file.endsWith('.json')) {
      const record = JSON.parse(await readFile(file, 'utf8'));
      if (record.passed === false) throw new Error(`${gate.id} references a failed report: ${file}`);
      if (record.source?.implementationDigest && record.source.implementationDigest !== source.implementationDigest) stale = true;
    }
  }
  if (stale) { blocked++; console.log(`STALE ${gate.id}: recorded evidence does not match the current implementation digest.`); }
  else console.log(`RECORDED ${gate.id}: ${gate.evidence.join(', ')}`);
}
console.log(`${blocked} release gates remain open. This checks bookkeeping/content identity, not legal truth, real-cloud authenticity or independence.`);
process.exitCode = blocked ? 1 : 0;
