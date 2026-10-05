// Controller-owned observation harness. Verdicts and expected outputs stay OUTSIDE this process.
// The VM separates candidate globals from instrumentation, but is NOT the security boundary.
// Production execution additionally requires an unprivileged, read-only, denied-egress container.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
const root = process.argv[2], inputs = JSON.parse(process.argv[3]);
const modules = new Map(), results = [];
for (const input of inputs) {
  try {
    if (!['export', 'empty-state'].includes(input.module) || !['exportTickets', 'emptyState'].includes(input.method)) throw new Error('Invalid observation request.');
    let context = modules.get(input.module);
    if (!context) {
      context = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } });
      const source = stripTypeScriptTypes(readFileSync(path.join(root, 'src', `${input.module}.ts`), 'utf8'));
      const module = new vm.SourceTextModule(source, { context });
      await module.link(() => { throw new Error('Imports are outside the pure-function fixture profile.'); });
      await module.evaluate({ timeout: 1000 });
      Object.defineProperty(context, '__meshExports', { value: module.namespace });
      modules.set(input.module, context);
    }
    // Only primitive strings cross into the candidate realm; never inject host objects or callbacks.
    Object.defineProperty(context, '__meshInput', { value: JSON.stringify(input.args), configurable: true });
    const value = vm.runInContext(`__meshExports.${input.method}(...JSON.parse(__meshInput))`, context, { timeout: 1000 });
    if (typeof value !== 'string' || value.length > 50000) throw new Error('Expected a bounded string result.');
    results.push({ value });
  } catch { results.push({ error: 'Candidate module failed its bounded observation.' }); }
}
process.stdout.write(JSON.stringify(results));
