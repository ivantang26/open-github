import { z } from 'zod';
import { assertPath, assertScope, digest, DomainError } from '../domain/guards';
import { signalInputSchema } from '../domain/collaboration-schemas';
import type { Attempt, Check, Evidence, MeshState, TaskKind } from '../domain/types';
import type { ProjectProfile } from '../projects/profile';

export interface RepositoryRuntime {
  root: string; canonical: string; isolated: boolean; profile: ProjectProfile;
  injectPublicationResponseLoss?(integrationId: string): Promise<void>;
  init(): Promise<string>; head(): Promise<string>; location(id: string): string;
  fork(id: string, baseOid: string): Promise<string>;
  git(folder: string, ...args: string[]): Promise<string>;
  write(folder: string, files: Record<string, string>): Promise<void>;
  read(folder: string, file: string): Promise<string>;
  commit(folder: string, message: string): Promise<string>;
  inspect(folder: string, base: string, head: string): Promise<{ paths: string[]; diff: string }>;
  fetchCandidate(folder: string, attemptId: string, head: string): Promise<void>;
  publish(folder: string, expected: string, next: string): Promise<string>;
  readPinned(oid: string, name: string): Promise<string>;
  evidencePayload(id: string): Promise<string>;
  profileDigest(): Promise<string>;
  validate(folder: string, oid: string, kinds: TaskKind[]): Promise<Evidence>;
  retain?(folder: string, oid: string): Promise<void>;
  release?(id: string): Promise<void>;
  cleanup?(): Promise<void>;
}
export interface StatePersistence { load(): Promise<MeshState | undefined>; save(state: MeshState): Promise<void> }
export const actionSchema = z.discriminatedUnion('tool', [
  z.object({ tool: z.literal('read_file'), path: z.string().max(200) }).strict(),
  z.object({ tool: z.literal('list_files') }).strict(),
  z.object({ tool: z.literal('read_signals'), after: z.number().int().nonnegative().default(0) }).strict(),
  signalInputSchema.extend({ tool: z.literal('signal') }),
  z.object({ tool: z.literal('edit_file'), path: z.string().max(200), expectedDigest: z.string().regex(/^[a-f0-9]{64}$/), content: z.string().max(100000) }).strict(),
  z.object({ tool: z.literal('check'), profile: z.string().regex(/^[a-z][a-z0-9-]{2,47}$/) }).strict(),
  z.object({ tool: z.literal('checkpoint'), summary: z.string().min(1).max(1500), nextActions: z.array(z.string().max(300)).max(8) }).strict(),
  z.object({ tool: z.literal('finish'), summary: z.string().min(1).max(1500) }).strict(),
]);
export type AgentAction = z.infer<typeof actionSchema>;
export type AgentMessage = { role: 'system' | 'user' | 'assistant'; content: string };
export interface AgentProvider {
  readonly config: { provider: string; model: string; endpoint: string; adapterVersion: string; maxOutputTokens: number };
  step(messages: AgentMessage[], signal: AbortSignal): Promise<{ action: AgentAction; inputTokens: number; outputTokens: number }>;
}
export function assertAgentFile(attempt: Attempt, path: string, write = false) {
  assertPath(path);
  if (!attempt.contextBundle) throw new DomainError('CONTEXT_MISSING', 'Pinned context is required.');
  const readable = attempt.contextBundle.files || [...attempt.contextBundle.task.paths, 'README.md', 'tickets.json', 'src/export.ts', 'src/empty-state.ts'];
  if (!readable.includes(path)) throw new DomainError('SCOPE_VIOLATION', 'File is not in the bounded context.');
  if (write) {
    assertScope([path], attempt.contextBundle.contract);
    if (!attempt.contextBundle.task.paths.includes(path)) throw new DomainError('SCOPE_VIOLATION', 'Edits must stay within the pinned task scope.');
  }
}
export function checkedEdit(attempt: Attempt, path: string, original: string, expectedDigest: string, content: string) {
  assertAgentFile(attempt, path, true);
  if (digest(original) !== expectedDigest) throw new DomainError('STALE_VERSION', 'Read the current file before editing it.');
  if (new TextEncoder().encode(content).length > 100000) throw new DomainError('SCOPE_VIOLATION', 'Editable file exceeds the fixture limit.');
  return content;
}
export function protectedSummary(checks: Check[]) { return checks.map(c => ({ name: c.name, passed: c.passed })); }
