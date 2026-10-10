# Cloud execution: configure, measure, then claim

**The deployed path remains unverified.** Worker compilation, a local video and scripted-provider tests are not real Cloudflare execution or inference evidence. No command in this document grants permission to spend, publish source or submit an entry.

## Prerequisites and owner approval

- Node 24+, Git and a **running Docker engine** on PATH.
- A Cloudflare account with Workers, Durable Objects, Containers/Sandbox, Artifacts, D1 and R2 access. Use dedicated non-production resources.
- A narrowly scoped Wrangler identity, actual resource IDs, an Access application and exact project memberships.
- An owner-reviewed **finite cloud and model spending envelope**. Live mode needs a chosen, available model and explicit token limits.
- Synthetic reviewed profiles only. Arbitrary/private source is not supported.

Run `npm run cloud:preflight`. It checks local readiness, configured identifiers, approval and Wrangler identity without creating resources or running models. A passing preflight still does not prove deployment safety. The current environment lacks Docker, authenticated Wrangler, actual bindings and approval.

## Build evidence before deployment

```sh
npm ci
npm run build
npm run cloud:bundle
npm run cloud:container-check
```

`cloud:bundle` generates fixture/SDK types, checks cloud TypeScript and performs a Worker-only dry-run with containers removed **only from a temporary check config**. Never use that as a deployment fallback.

`cloud:container-check` builds `Dockerfile.p0` for Linux/amd64, then executes the RouteKit observation harness as UID 1000 with a read-only root/source mount, no network and bounded resources. It writes `release/container-check.json`. It is local Docker evidence, not a deployed security audit. The built image is retained locally under the reported tag.

The Node base and Sandbox shim are pinned to public registry digests. Those digests were resolved from Docker Hub metadata, not from a successful local build. Debian packages are installed during image construction; no claim of byte-identical image rebuilds is made. Validation additionally checks the actual runtime image digest and protected harness digest, and rejects mismatches.

## Create dedicated account resources

Authenticate using `npx wrangler login` or a scoped account token. Select the intended account; do not let an unattended script choose a production account. Review prices before resource commands:

```sh
npx wrangler d1 create changemesh-members --config apps/cloud/wrangler.jsonc
npx wrangler r2 bucket create changemesh-evidence --config apps/cloud/wrangler.jsonc
```

Retain the actual D1 ID. Confirm the intended Artifacts namespace/entitlement. The checked-in config intentionally contains placeholders and disables execution; do not deploy it as a completed entry.

Copy `docs/deployment.example.json` to ignored `.operator/deployment.json`, replace every placeholder, and select a **distinct** workspace/Artifacts namespace for this experiment. Then:

```sh
npm run cloud:configure -- --input .operator/deployment.json
```

This creates ignored `apps/cloud/wrangler.operator.jsonc`. It does not create resources or install secrets. All paths are relative to the existing Worker directory. Review the result. `enabled` defaults to false; `verificationEnabled` defaults to false.

```sh
npx wrangler d1 migrations apply changemesh-members --remote --config apps/cloud/wrangler.operator.jsonc
npx wrangler secret put CAPABILITY_SECRET --config apps/cloud/wrangler.operator.jsonc
npx wrangler secret put DEMO_UPLOAD_TOKEN --config apps/cloud/wrangler.operator.jsonc
# Only for an explicitly approved live deployment:
npx wrangler secret put OPENAI_API_KEY --config apps/cloud/wrangler.operator.jsonc
```

Use distinct random secrets of at least 32 characters for capabilities and smoke/replay uploads. Set them interactively or through your secret manager, never source files, screenshots or `VITE_*` variables.

## Access and exact membership

Configure the exact HTTPS Access team issuer and application audience. Protect operator and internal routes. A deliberately public replay may have its own narrow policy; never bypass Access for project APIs or internal routes.

Project operations require a signed Access JWT with email and an enabled D1 membership. An Access service token **alone** does not satisfy the required human-email claim. Use a current human Access session for the exercise CLI, configured locally as `CF_ACCESS_JWT`; it is sent as `CF_Authorization`, not confused with the separate internal bearer secret. Optional `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` are forwarded together where an Access policy needs them.

Pre-seed the owner for every exact project ID being exercised:

```sql
INSERT INTO memberships (workspace_id, project_id, email, role, enabled)
VALUES ('REVIEWED_WORKSPACE', 'relayboard-cloud-test', 'ACTUAL_OWNER_EMAIL', 'owner', 1);
```

Use your actual reviewed values, not these placeholders. The supported roles are owner, builder, reviewer and viewer. There is no wildcard, automatic first owner or API-based membership grant. Keep D1 write authority separate from application access.

## Configure finite spending

Copy `docs/spending-approval.example.json` to `.operator/spending-approval.json`. The owner must supply their name, an expiry, exact application origin/account, cloud/model dollar ceilings, maximum trials/attempts and token limits. Set these names in your private shell or `.env`:

```text
CHANGEMESH_CLOUD_URL=https://YOUR-ACTUAL-WORKER.workers.dev
CHANGEMESH_SPENDING_APPROVAL=.operator/spending-approval.json
CF_ACCESS_JWT=<current authorized human Access session>
DEMO_UPLOAD_TOKEN=<separate internal smoke/replay secret>
```

Live approvals additionally require a model, `totalTokenLimit` and an operator-reviewed worst-case `maxUsdPerMillionTokens`. The latter is a conservative planning rate, **not an automatically verified price or invoice**. The local ledger reserves a whole trial's token ceiling and refuses repeated projects or exhausted trial/token/currency reservations. Crashes and uncertain trials are not silently refunded. Inspect `.operator/spending-*.json` and provider billing; never reset a ledger to hide uncertainty.

Cloud-resource dollar limits require operator billing monitoring and prompt shutdown/deletion of dedicated resources. Neither a local ledger nor model token counts impose a hard Cloudflare invoice cap. A three-attempt run normally reserves 3 × 64,000 tokens; configure at least 192,000 per project, and more if intentionally funding replacements.

## Deploy the complete deterministic workflow first

Set `mode: "deterministic"`, `enabled: true`, and, only for the recovery test, `verificationEnabled: true` in the reviewed deployment input. Regenerate its config. Then:

```sh
npm run cloud:deploy -- --confirm-spend
npm run cloud:preflight
npm run cloud:smoke -- --confirm-spend
npm run cloud:exercise -- --project relayboard-cloud-test --mode deterministic --inject-lost-response --confirm-spend
```

The deploy wrapper requires Docker and approval, builds/checks the application, stamps a normalized implementation digest and retains a deployment report. It does not use the Worker-only config. `cloud:smoke` validates the **configured namespace**, creates disposable repositories, tests pinned fork reads, stale expected-head refusal and two competing publishers, then attempts cleanup. Its session ID fences cleanup to the correct disposable resources.

The exercise verifies the deployed implementation digest, creates the pre-authorized fresh project, checks anonymous denial, runs actual cloud attempts, requires observed image/R2 evidence and waits for review. **By default you approve and publish in the browser.** `--approve-test-publication` explicitly opts into automated test approval, which is labeled and never counted as measured human review.

`--inject-lost-response` arms an owner-only hook, gated by the deployment setting. After a real successful Git push, the runtime deliberately withholds its response. The coordinator must reconcile the actual head and retain exactly one receipt. This is a **controlled post-push response-loss test**, not proof of process death, an independent cold-start recovery test, or a general chaos/security audit.

Reports are written under `release/`, including command/deployment identities, request intervals, evidence/receipt references and limitations. Review failures rather than changing expected results. A timed-out exercise attempts to pause/cancel observed active work; if that fails, use the operator emergency stop and inspect actual resources. Referenced provenance is retained and can continue to incur storage charges.

## Real agents and collaboration evidence

After deployed security/role/egress checks pass, configure the approved `model`, `mode: "live"` and `tokenLimit`; install the provider secret and redeploy. The adapter only calls `https://api.openai.com/v1/chat/completions`. It does not use arbitrary provider proxies or Azure credentials implicitly.

```sh
npm run cloud:exercise -- --project live-par-1 --mode live --concurrency 3 --trial 1 --confirm-spend
```

Use a fresh exact D1 membership/project ID. The exercise requires real successful OpenAI calls for all candidates and at least three overlapping successful request intervals for a parallel run. Pending/failed calls do not count. HTTP request overlap is not provider-internal GPU telemetry.

A live conflict **does not automatically trigger a fixture repair**. Resolve explicitly in the UI. Only `--allow-fixture-resolution` authorizes the known fixture repair; its adapter/provenance is recorded, and it cannot be described as autonomous conflict resolution.

Inspect the exported attempts, candidates and signals. Capture a concrete example of an agent reading a coordination note, replying about an interface decision and changing code consistently with that decision. Merely retrieving a signal does not prove agreement or improved outcomes. Separately exercise cancellation after a persisted checkpoint and an explicitly funded replacement. Record actual results; no such remote run is certified here.

For the internal five-pair benchmark, prepare ten fresh exact project memberships (`live-seq-1`/`live-par-1` through 5), alternate run order, keep code/model/profile constant, and record every failure/retry. Use concurrency 1 and 3 respectively. Collect the ten report paths in a JSON array and run:

```sh
npm run benchmark:live-report -- --manifest .operator/live-report-paths.json
```

The analyzer makes no model calls. It rejects simulated/local/reused/incomparable reports. Its small-sample timing summary is descriptive, not a population speedup claim. Human review and invoice values remain null unless independently measured; publish failures and billing information separately. These benchmark targets come from the PRD, not additional explicit organizer requirements.

## Public replay and cleanup

Only after rights and sanitization review:

```sh
npm run cloud:publish-demo -- --project relayboard --confirm-public
```

This uploads the current completed local snapshot and the profile's whole pinned file set, checking a common canonical OID and refusing configured secrets. It forwards Access credentials separately from the internal upload bearer token. Public replay is rate-limited, read-only, project-specific and **never starts execution**. Manual content/privacy review is still required.

Owner **Clean idle resources** stops idle execution and removes unreferenced forks, not retained provenance. Setting `enabled: false` and redeploying stops new work and grant renewal; preserve pending publication records for reconciliation. Cleanup is not full teardown. Inspect Artifacts, R2, D1 and container resources after failures. Deleting a Worker does not imply those resources disappeared. Delete only the intended dedicated resources after exporting evidence and reviewing retention consequences.

## References

- https://developers.cloudflare.com/sandbox/get-started/
- https://developers.cloudflare.com/sandbox/sdk/migrate/
- https://developers.cloudflare.com/sandbox/reference/files/
- https://developers.cloudflare.com/containers/api/durable-object-container/
- https://developers.cloudflare.com/artifacts/api/workers-binding/
- https://developers.cloudflare.com/artifacts/guides/authentication/
- https://developers.cloudflare.com/artifacts/api/git-protocol/

SDK baseline: Sandbox 1.0.0 and Wrangler 4.148.0. Account availability, networking, billing and runtime behavior must be verified on the actual deployment.
