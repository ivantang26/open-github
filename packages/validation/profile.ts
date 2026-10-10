import { z } from 'zod';
import { canonical } from '../domain/guards';
import type { Check, TaskKind } from '../domain/types';
import { relayboard } from '../projects/catalog';
import type { ProjectProfile } from '../projects/profile';
export type ValidationCase = { name: string; module: string; method: string; args: unknown[]; expected?: unknown; contains?: string };
export function validationCases(kinds: TaskKind[], nonce: string, profile: ProjectProfile = relayboard): ValidationCase[] {
  const substitute = (value: unknown): unknown => typeof value === 'string' ? value.replaceAll('$NONCE', nonce)
    : Array.isArray(value) ? value.map(substitute)
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, v]) => [key, substitute(v)])) : value;
  return profile.checks.filter(c => c.requires.every(k => kinds.includes(k))).map(({ requires: _requires, ...c }) => substitute(c) as ValidationCase);
}
export const executionInput = (cases: ValidationCase[]) => cases.map(({ module, method, args }) => ({ module, method, args }));
export function observe(cases: ValidationCase[], stdout: string): Check[] {
  try {
    const output = z.array(z.object({ value: z.unknown().optional(), error: z.string().max(1500).optional() }).strict()).length(cases.length).parse(JSON.parse(stdout));
    return cases.map((c, i) => {
      const value = output[i].value;
      const passed = !output[i].error && Object.hasOwn(output[i], 'value') && (c.contains !== undefined ? typeof value === 'string' && value.toLowerCase().includes(c.contains.toLowerCase()) : canonical(value) === canonical(c.expected));
      return { name: c.name, passed, detail: passed ? 'Expected behavior independently observed' : 'Candidate output did not satisfy the controller-owned oracle.' };
    });
  } catch { return [{ name: 'Protected runner output', passed: false, detail: 'Missing, forged, oversized, or malformed observation output.' }]; }
}
export const describeProfile = (profile: ProjectProfile) => JSON.stringify({ version: 3, project: profile, dependencies: 'none; imports disabled; pure TypeScript exports only', isolation: 'container + permission model; VM is instrumentation, not the security boundary' });
export const profileDescriptor = describeProfile(relayboard);
