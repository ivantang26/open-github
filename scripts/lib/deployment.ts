import { z } from 'zod';
export const deploymentSchema = z.object({
  accountId: z.string().regex(/^[a-f0-9]{32}$/), workerName: z.string().regex(/^[a-z][a-z0-9-]{2,62}$/),
  workspaceId: z.string().regex(/^[a-zA-Z0-9_-]{3,80}$/), databaseId: z.string().uuid(),
  databaseName: z.string().regex(/^[a-z][a-z0-9-]{2,62}$/), bucketName: z.string().regex(/^[a-z0-9][a-z0-9-]{2,62}$/),
  artifactsNamespace: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/), accessIssuer: z.string().url(), accessAudience: z.string().min(16).max(256),
  mode: z.enum(['deterministic', 'live']).default('deterministic'), enabled: z.boolean().default(false), verificationEnabled: z.boolean().default(false),
  model: z.string().regex(/^[\w.:-]{1,100}$/).optional(), tokenLimit: z.number().int().min(192000).max(1000000).optional(),
}).strict().superRefine((c, ctx) => {
  const issuer = new URL(c.accessIssuer);
  if (issuer.protocol !== 'https:' || !issuer.hostname.endsWith('.cloudflareaccess.com') || issuer.pathname !== '/' || issuer.search || issuer.hash || issuer.username || issuer.password) ctx.addIssue({ code: 'custom', message: 'Use an exact HTTPS Access team issuer.' });
  if ([c.accountId, c.databaseId].some(value => !/[1-9a-f]/.test(value.replaceAll('-', '')))) ctx.addIssue({ code: 'custom', message: 'All-zero resource IDs are placeholders, not a deployment.' });
  if ([c.accessIssuer, c.accessAudience, c.workerName].some(v => /replace|example|configure|your-team/i.test(v))) ctx.addIssue({ code: 'custom', message: 'Replace all example values before deployment.' });
  if (c.mode === 'live' && (!c.model || !c.tokenLimit)) ctx.addIssue({ code: 'custom', message: 'Live mode requires an approved model and explicit token limit.' });
});
export type Deployment = z.infer<typeof deploymentSchema>;
export function configureDeployment(base: Record<string, any>, input: unknown) {
  const c = deploymentSchema.parse(input);
  return { ...base, name: c.workerName, account_id: c.accountId,
    vars: { WORKSPACE_ID: c.workspaceId, EXECUTION_MODE: c.mode, EXECUTION_ENABLED: String(c.enabled), VERIFICATION_ENABLED: String(c.verificationEnabled), ACCESS_ISSUER: c.accessIssuer.replace(/\/$/, ''), ACCESS_AUDIENCE: c.accessAudience, ...(c.mode === 'live' ? { OPENAI_MODEL: c.model, LIVE_TOKEN_LIMIT: String(c.tokenLimit) } : {}) },
    d1_databases: [{ ...base.d1_databases[0], database_name: c.databaseName, database_id: c.databaseId }],
    r2_buckets: [{ ...base.r2_buckets[0], bucket_name: c.bucketName }],
    artifacts: [{ ...base.artifacts[0], namespace: c.artifactsNamespace }],
  };
}
