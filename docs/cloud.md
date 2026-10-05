# Cloud execution setup — gated and unverified remotely

The source now includes an authoritative cloud execution path and a separate public replay. **No deployment, container build or live inference has been verified in this environment.** Docker and account/provider credentials are absent. Nothing in this guide authorizes spending or publication.

## 1. Prerequisites and budget

Confirm account entitlements for Workers, Durable Objects, Containers/Sandbox, Artifacts, D1 and R2. Review their current prices. Install Node 24+, Git and a running Docker engine. Authenticate Wrangler with a narrowly scoped account credential; never put account credentials in a browser or a container.

Approve a finite envelope before enabling execution: model identifier, token ceiling, maximum attempts/trials, and a separate cloud-resource spending limit. The implementation caps each attempt at 64,000 tokens by default and requires an explicit project `LIVE_TOKEN_LIMIT` of 64,000–1,000,000 in live mode. **These bounds are not a dollar quote or permission to spend.** Failed/unknown responses retain conservative usage charges.

Keep the sample repository synthetic. Arbitrary/private imports are not supported.

## 2. Local verification

```sh
npm ci
npm run build
npm run cloud:bundle   # Worker-only check; no image build or deployment
npm run cloud:check    # actual config: Docker required even for dry-run
```

`cloud:types` regenerates the controlled fixture/harness module and SDK types. Do not edit generated fixture source. `cloud:bundle` removes container configuration only in a temporary file that is always used with `--dry-run`. It cannot attest to image startup, isolation, remote bindings or credentials.

`Dockerfile.p0` uses the Sandbox 1.0 shim and Node 24.21.0. Review/build/scan the image, pin its actual registry digest, and retain that identity. Validation refuses an image whose runtime-reported identity is not digest-pinned or whose protected harness differs. `.dockerignore` excludes all files except the Dockerfile and protected harness from the build context.

## 3. Configure account resources

Review `apps/cloud/wrangler.jsonc`. Its defaults intentionally use `EXECUTION_ENABLED=false`, placeholder Access settings, and an all-zero D1 ID. **Replace the placeholders; do not deploy unchanged.** Use dedicated resources rather than an existing production namespace.

Example operator commands (creating resources can incur charges):

```sh
npx wrangler d1 create changemesh-members --config apps/cloud/wrangler.jsonc
# Copy the returned database ID into the reviewed D1 binding.
npx wrangler d1 migrations apply changemesh-members --remote --config apps/cloud/wrangler.jsonc
npx wrangler r2 bucket create changemesh-evidence --config apps/cloud/wrangler.jsonc
```

Confirm the configured Artifacts namespace is available to your account. `changemesh-prototype-smoke` is the supplied example; use a dedicated name appropriate to the deployment. Provisioning uses generated repository names and never imports arbitrary URLs.

Configure `WORKSPACE_ID`, `ACCESS_ISSUER` (`https://YOUR-TEAM.cloudflareaccess.com`) and the exact Access application audience. Configure Access for the operator application/API; if using the public replay, give only `/demo` and its replay API an appropriate public policy. Never create an Access bypass for operator or internal routes.

Apply the D1 migration, then explicitly seed membership. Example SQL, with a real authorized email substituted by the owner:

```sql
INSERT INTO memberships (workspace_id, project_id, email, role, enabled)
VALUES ('workspace_p0', 'relayboard', 'owner@example.com', 'owner', 1);
```

Supported roles are owner, builder, reviewer and viewer. There is no automatic first-user owner. Protect D1 write access independently from the application.

Set secrets with Wrangler's interactive secret command, not source files or `VITE_*` variables:

```sh
npx wrangler secret put CAPABILITY_SECRET --config apps/cloud/wrangler.jsonc
# Use a distinct random secret of at least 32 characters.
npx wrangler secret put OPENAI_API_KEY --config apps/cloud/wrangler.jsonc
# Optional, separate operator-only smoke/replay upload secret:
npx wrangler secret put DEMO_UPLOAD_TOKEN --config apps/cloud/wrangler.jsonc
```

## 4. Deploy and validate deterministic cloud execution first

After explicit approval of costs and configuration, set `EXECUTION_MODE=deterministic` and `EXECUTION_ENABLED=true`. Build and deploy with `npm run cloud:deploy`. No model key is needed for deterministic mode, but containers, repository operations and storage can cost money.

Sign in through Access. The application offers **Create RelayBoard template** only after membership is verified. Provisioning currently waits for repository readiness and template seeding. Failed provisioning does not return a ready snapshot; retries use the same generated logical project.

Run the fixed three-task workflow. Verify separate Artifacts forks and container identities, exact evidence/image/profile identities, role separation, interrupt/replacement, cleanup, and durable receipts. Follow the remote security and failure cases in [security.md](security.md). Store sanitized reports in `docs/evidence/`; do not mark a gate complete based on successful deployment alone.

## 5. Required Artifacts expected-head smoke

The existing disposable smoke route is separate from live project authority. Configure `CHANGEMESH_CLOUD_URL` and the operator-only `DEMO_UPLOAD_TOKEN` in the local shell or `.env`, then explicitly authorize:

```sh
npm run cloud:smoke -- --confirm-spend
```

It creates a disposable repository/fork, seeds Git, checks pinned reads, performs an explicit expected-value push, rejects a stale expected value, reconciles the remote head and attempts cleanup. Record the actual report. A successful binding compile is not this test.

If cleanup fails, the replay Durable Object retains generated smoke names. Use its authenticated cleanup operation or inspect only those disposable resources. Do not repeatedly create resources to conceal a leaked operation.

## 6. Enable a real model only after the safety gates

Select a model actually available to your account with the required JSON response behavior. Configure `OPENAI_MODEL`, `EXECUTION_MODE=live` and the approved `LIVE_TOKEN_LIMIT`; then redeploy. The adapter uses only `https://api.openai.com/v1/chat/completions`. No arbitrary provider proxy is accepted.

Start a fresh controlled workspace/project for independent trials. Do not reapply an already integrated fixture and call it a fresh benchmark. Verify three overlapping real provider attempts, retained checkpoints, measured usage and exact combined validation. A scripted test provider does not qualify. Record five sequential/parallel trial pairs with model/configuration, failures/retries, costs, time to first candidate, review time, total receipt time and uncertainty. No such live trial has been performed yet.

## 7. Public replay and cleanup

A replay is not an execution endpoint. Complete and inspect a local fixture, then use:

```sh
npm run cloud:publish-demo -- --confirm-public
```

The script uploads a deliberately public snapshot and four source files only after checking a common canonical OID. Manually inspect every field; this is not universal secret detection. Cloud `/api/v1/demo` and `/api/v1/demo/files` are rate-limited and read-only. They remain separate from the authenticated project API.

Owner **Clean idle resources** stops known idle execution and removes unreferenced forks. Referenced candidates/checkpoints/integrations and canonical history are retained; cleanup is not full teardown. Inspect platform resources after timeouts or partial failures. `EXECUTION_ENABLED=false` stops new work and revokes attempt grant renewal; preserve pending publication operations for reconciliation.

Deleting the Worker does not imply that every repository, R2 object, D1 database or stored container resource was deleted. Review each platform's retention/deletion semantics and explicitly delete only the intended dedicated resources. Local `npm run teardown -- --confirm-local` never deletes cloud resources.

## References used

- https://developers.cloudflare.com/sandbox/get-started/
- https://developers.cloudflare.com/sandbox/network/
- https://developers.cloudflare.com/sandbox/reference/files/
- https://developers.cloudflare.com/artifacts/api/workers-binding/
- https://developers.cloudflare.com/artifacts/guides/authentication/
- https://developers.cloudflare.com/artifacts/api/git-protocol/

SDK baseline: Sandbox 1.0.0, Wrangler 4.147.0. Account availability and runtime behavior still need the actual deployment tests above.
