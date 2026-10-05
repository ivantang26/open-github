import { readFile, access } from 'node:fs/promises';
import { z } from 'zod';
const schema = z.object({ schemaVersion: z.literal(1), gates: z.array(z.object({ id: z.string(), status: z.enum(['verified', 'blocked', 'unverified']), reason: z.string(), evidence: z.array(z.string()) })) });
const manifest = schema.parse(JSON.parse(await readFile('docs/release-evidence.json', 'utf8')));
let blocked = 0;
for (const gate of manifest.gates) {
  if (gate.status !== 'verified') { blocked++; console.log(`OPEN ${gate.id}: ${gate.reason}`); continue; }
  if (!gate.evidence.length) throw new Error(`${gate.id} has no evidence reference.`);
  for (const file of gate.evidence) await access(file);
  console.log(`RECORDED ${gate.id}: ${gate.evidence.join(', ')}`);
}
console.log(`${blocked} release gates remain open. This validates evidence bookkeeping, not the truth or independence of an attestation.`);
process.exitCode = blocked ? 1 : 0;
