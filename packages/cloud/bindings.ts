import type { ProjectCoordinator } from './project';
import type { ExecutionSandbox } from './sandbox';
export interface P0Bindings {
  PROJECTS: DurableObjectNamespace<ProjectCoordinator>;
  EXECUTION: DurableObjectNamespace<ExecutionSandbox>;
  ARTIFACTS: Artifacts;
  EVIDENCE: R2Bucket;
  MEMBERS: D1Database;
  ACCESS_ISSUER: string; ACCESS_AUDIENCE: string;
  WORKSPACE_ID: string;
  OPENAI_API_KEY?: string; OPENAI_MODEL?: string; EXECUTION_MODE?: 'live' | 'deterministic';
  CAPABILITY_SECRET: string;
  LIVE_TOKEN_LIMIT?: string;
  EXECUTION_ENABLED?: string;
  VERIFICATION_ENABLED?: string;
  SOURCE_COMMIT?: string;
  SOURCE_DIGEST?: string;
}
