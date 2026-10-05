import { writeFile } from 'node:fs/promises';
try { process.loadEnvFile?.('.env'); } catch { /* Optional */ }
const token = process.env.CHANGEMESH_OPERATOR_TOKEN;
const response = await fetch(`http://127.0.0.1:${process.env.PORT || 4310}/api/v1/projects/relayboard/export`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(10000) });
if (!response.ok) throw new Error('Export failed. Start the local controller and check operator access.');
const output = process.argv[2] || 'changemesh-run.json';
await writeFile(output, await response.text());
console.log(`Saved ${output}. This is a deterministic local run manifest, not a cloud execution report.`);
