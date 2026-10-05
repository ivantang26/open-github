import { describe, expect, it } from 'vitest';
import { assertGraph, assertPath, assertScope, canonical, digest } from '../packages/domain/guards';

describe('Domain policy', () => {
  it('rejects cycles and cross-project dependencies', () => {
    expect(() => assertGraph([{ id: 'a', dependencies: ['b'] }, { id: 'b', dependencies: ['a'] }])).toThrow('cycle');
    expect(() => assertGraph([{ id: 'a', dependencies: ['foreign'] }])).toThrow('project');
    expect(() => assertGraph([{ id: 'a', dependencies: [] }, { id: 'b', dependencies: ['a'] }])).not.toThrow();
  });
  it.each(['../secret', '/etc/passwd', 'C:/secrets', 'src\\a', 'src/../a', '.git/config', 'src//a', 'src/./a', 'a\0b'])('rejects unsafe path %s', p => expect(() => assertPath(p)).toThrow());
  it('enforces allowed and forbidden paths independently', () => {
    const policy = { allowedPaths: ['src/'], forbiddenPaths: ['src/policy.ts'] };
    expect(() => assertScope(['src/main.ts'], policy)).not.toThrow();
    expect(() => assertScope(['src/policy.ts'], policy)).toThrow();
    expect(() => assertScope(['tests/oracle.ts'], policy)).toThrow();
  });
  it('canonicalizes nested key order but preserves array order', () => {
    expect(digest({ b: { z: 1, a: 2 }, a: 0 })).toBe(digest({ a: 0, b: { a: 2, z: 1 } }));
    expect(canonical([1, 2])).not.toBe(canonical([2, 1]));
  });
});
