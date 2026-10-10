import type { ProjectProfileView } from '../projects/profile';
export type TaskKind = string;
export type TaskState = 'queued' | 'running' | 'review' | 'integrated' | 'canceled' | 'failed';
export type AttemptState = 'running' | 'submitted' | 'canceled' | 'expired' | 'failed' | 'superseded';
export type ExecutionMode = 'deterministic' | 'live';
export type IntegrationState = 'conflict' | 'ready' | 'failed' | 'approved' | 'publishing' | 'published' | 'rejected' | 'stale';
export interface Criterion { id: string; text: string }
export interface Contract {
  id: string; revision: number; digest: string; title: string; outcome: string;
  criteria: Criterion[]; allowedPaths: string[]; forbiddenPaths: string[]; createdAt: string;
}
export interface Task {
  id: string; title: string; description: string; kind: TaskKind; paths: string[];
  criteria: string[]; dependencies: string[]; budgetTurns: number; state: TaskState;
  attemptIds: string[]; contractRevision: number;
}
export interface Checkpoint {
  id: string; currentOid: string; actions: string[]; unresolved: string[];
  nextActions: string[]; observedChecks: string[]; createdAt: string;
}
export interface Attempt {
  id: string; taskId: string; generation: number; state: AttemptState; baseOid: string;
  headOid?: string; forkId: string; contractRevision: number; contextDigest: string;
  adapter: 'deterministic-v1' | 'openai-json-v1'; stage: string; turns: number; startedAt: string;
  provider?: { provider: string; model: string; endpoint: string; adapterVersion: string; maxOutputTokens: number };
  inputTokens?: number; outputTokens?: number; estimatedRequests?: number; reservedTokens?: number; terminationConfirmed?: boolean;
  completedAt?: string; leaseExpiresAt: number; checkpoint?: Checkpoint;
  resumedFrom?: string; error?: string; errorCode?: string; seenSignalIds?: string[];
  contextBundle?: { contract: Contract; task: Task; baseOid: string; policy: Policy; checkpoint: Checkpoint | null; files?: string[]; profileId?: string };
}
export interface Candidate {
  id: string; attemptId: string; taskId: string; baseOid: string; headOid: string;
  paths: string[]; diff: string; contractRevision: number; createdAt: string;
}
export interface Check { name: string; passed: boolean; detail: string }
export interface Evidence {
  id: string; candidateOid: string; profileDigest: string; payloadDigest: string;
  checks: Check[]; exitCode: number; startedAt: string; finishedAt: string;
  runtime: string; command: string; imageDigest?: string; dependencyLockDigest?: string; logRef?: string;
}
export interface Approval {
  id: string; actor: string; tupleDigest: string; createdAt: string;
}
export interface Integration {
  id: string; candidateIds: string[]; expectedHead: string; headOid?: string;
  contractRevision: number; policyRevision: number; status: IntegrationState;
  diff: string; conflicts: string[]; conflictFiles?: Record<string, string>; resolution?: string; evidence?: Evidence;
  resolutionAttempt?: { id: string; adapter: 'fixture-resolver-v1' | 'owner-resolution-v1'; contextDigest: string; candidateIds: string[]; allowedPaths: string[]; startedAt: string; completedAt?: string; headOid?: string; actor?: string; filesDigest?: string };
  approval?: Approval; reason?: string; createdAt: string;
  kind?: 'change' | 'revert'; revertsOid?: string; superseded?: boolean; weaveId?: string; weaveDigest?: string;
}
export interface PublishOperation {
  id: string; integrationId: string; expectedHead: string; newOid: string;
  approval: Approval; phase: 'publishing' | 'complete' | 'conflict';
}
export interface Receipt {
  id: string; operationId: string; integrationId: string; candidateIds: string[];
  contractRevision: number; policyRevision: number; expectedHead: string;
  publishedOid: string; targetRef: string; approval: Approval; evidence: Evidence;
  publishedAt: string;
}
export interface MeshEvent {
  id: string; sequence: number; type: string; entityId: string; message: string;
  occurredAt: string; tone: 'info' | 'success' | 'warning';
}
export interface Policy { revision: number; concurrency: number; maxTurns: number; maxRuntimeSeconds: number; paused: boolean; publicationEnabled: boolean; maxTokensPerAttempt?: number }
export interface CoordinationSignal {
  id: string; sequence: number; path: string; kind: 'intent' | 'question' | 'observation'; message: string;
  actor: string; attemptId?: string; taskId?: string; contractRevision: number; baseOid: string;
  replyTo?: string; createdAt: string;
}
export interface Weave {
  id: string; name: string; candidateIds: string[]; heads: Record<string, string>; expectedHead: string;
  contractRevision: number; policyRevision: number; profileDigest: string; resolution: 'none' | 'csv-fixture' | 'profile-fixture';
  recipeDigest: string; createdAt: string; createdBy: string; trialIds: string[];
}
export interface ProviderCall {
  id: string; attemptId: string; provider: string; model: string; startedAt: string;
  finishedAt?: string; outcome: 'pending' | 'succeeded' | 'failed'; inputTokens?: number; outputTokens?: number;
}
export interface MeshState {
  schemaVersion: 1; version: number; workspaceId: string;
  project: { id: string; name: string; description: string; canonicalHead: string; targetRef: string; profile?: ProjectProfileView };
  contracts: Contract[]; tasks: Task[]; attempts: Attempt[]; candidates: Candidate[];
  integrations: Integration[]; operations: PublishOperation[]; receipts: Receipt[];
  events: MeshEvent[]; policy: Policy; providerCalls?: ProviderCall[];
  policies?: Policy[]; confirmedTasks?: string[]; signals?: CoordinationSignal[]; weaves?: Weave[];
  budget?: { tokenLimit: number; tokensSpent: number; reservedTokens: number }; 
  idempotency: Record<string, { digest: string; result: unknown }>;
  outbox: { id: string; attemptId: string; state: 'pending' | 'running' | 'done' }[];
}
export type Snapshot = Omit<MeshState, 'idempotency' | 'outbox'> & {
  mode: ExecutionMode; readOnly: boolean; authRequired: boolean; reviewDigests: Record<string, string>; replay?: boolean;
  environment?: 'local' | 'cloud'; role?: 'owner' | 'builder' | 'reviewer' | 'viewer';
};
