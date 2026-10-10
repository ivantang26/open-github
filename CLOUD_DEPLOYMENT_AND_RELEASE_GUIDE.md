# ChangeMesh — Cloud Deployment and Final Release Guide

> **Historical P0 runbook.** Current project profiles, guarded deployment commands, Access-aware verification, spending approval, demo recording and packaging are documented in [docs/cloud.md](docs/cloud.md), [docs/competition-entry.md](docs/competition-entry.md) and [docs/verification.md](docs/verification.md). Follow those current instructions. The older counts, single-project assumptions and command examples below are retained as history, not the current release procedure.

> **Status: implementation advanced; cloud execution and release are not yet certified.**
> This is an operator runbook, not evidence of a successful deployment. Creating this document does not deploy resources, authorize spending, publish source, or submit an entry.

## 1. Purpose and current baseline

This guide takes the current project from a working local deterministic prototype to a remotely tested cloud workflow and an evidence-backed competition release.

At preparation time:

- `npm run typecheck` passed.
- `npm test` passed: **61 tests across 5 files**.
- `npm run release:check` reported **8 open release gates** and exited with code 1 as intended.
- Existing reports record a passing web build, two browser tests, and Worker-only bundling. These were not rerun while preparing this guide.
- No successful container build, remote deployment, live-model run, or remote security review is recorded.
- Docker and account/provider credentials were reported unavailable in the existing verification report; recheck the actual deployment machine.

**Completion means passing the release gates with real evidence, not simply deploying a Worker.** Submission readiness is also not a production-security certification.

### Read alongside this guide

- [Cloud setup](docs/cloud.md)
- [Release gates](docs/release-gates.md)
- [Machine-readable evidence ledger](docs/release-evidence.json)
- [Security boundaries](docs/security.md)
- [Known limitations](docs/limitations.md)
- [Verification report](docs/verification.md)
- [Architecture](docs/architecture.md)
- [Project README](README.md)

Commands below run from the project root. Shell examples use **Bash/Git Bash**, including on Windows. Replace placeholders before running commands. Resource creation, deployment, deterministic cloud runs, smoke tests, live runs, and storage may incur charges.

---

## 2. Architecture you are deploying

| Component | Responsibility | Configuration/source |
| --- | --- | --- |
| Worker and static assets | Serve the React app and route API requests | `apps/cloud/worker.ts`, `dist/web/` |
| Project Durable Object | Authoritative project state, leases, budgets, review decisions, alarms and reconciliation | `packages/cloud/project.ts` |
| Execution containers | Separate attempt, builder, validator and publisher execution identities | `packages/cloud/sandbox.ts`, `Dockerfile.p0` |
| Artifacts | Canonical Git repository and independent attempt/integration forks | `packages/cloud/runtime.ts` |
| Cloudflare Access | Authenticate operator identities | Access application plus Worker vars |
| D1 | Workspace/project membership and roles | `apps/cloud/migrations/0001_members.sql` |
| R2 | Retain validation evidence | `EVIDENCE` binding |
| OpenAI adapter | Bounded structured-output live attempts | `packages/runner/openai.ts` |
| Demo Durable Object | Separate explicitly published public replay and disposable smoke state | `DemoStore` in `apps/cloud/worker.ts` |

The intended execution chain is:

```text
Access identity + D1 membership
  -> controlled RelayBoard provisioning
  -> versioned contract and bounded tasks
  -> independent Artifacts forks and execution containers
  -> immutable candidate commits
  -> integration trial / explicit resolution
  -> fresh protected validation + R2 evidence
  -> human approval of exact review tuple
  -> separate trusted publisher with expected-head Git update
  -> durable receipt and reconciliation
```

A public replay is **not** this execution chain. Local separate Git repositories are **not** an OS security sandbox.

---

## 3. Ownership, spending and prerequisites

### 3.1 Assign accountable people

One person may hold several roles, but record responsibility explicitly.

| Role | Required decision/output |
| --- | --- |
| Owner | Approves costs, identities, licensing, publication and submission |
| Deployment operator | Provisions dedicated resources, deploys and retains deployment evidence |
| Security reviewer | Runs deployed authorization/isolation/adversarial tests |
| Benchmark operator | Conducts reproducible real-model trials and records failures/costs |
| Independent installer | Follows the release instructions on a clean machine |
| Release reviewer | Checks evidence, source tag, recording, links and final declarations |

### 3.2 Approve a finite budget before paid actions

Record an approval containing:

- Cloudflare account and dedicated resource names.
- Approved model and provider account.
- Separate currency limits for setup, deterministic cloud tests, live execution, benchmarks and recording rehearsals.
- Project token limit, per-attempt token reservation, concurrency, maximum retries and total trial count.
- Billing alert thresholds, monitoring owner and emergency-stop procedure.
- Approval time, expiry and the person authorized to increase limits.

`LIVE_TOKEN_LIMIT` accepts **64,000–1,000,000** tokens. It is not a dollar limit, provider invoice reconciliation, or cloud-resource spending cap.

**Important reservation detail:** the default live reservation is 64,000 tokens per attempt. Three simultaneous attempts need at least **192,000 unspent and unreserved project tokens** with that policy. A 64,000-token project limit will not fund a three-attempt dispatch. Check the current policy and accumulated usage; replacements/retries also need budget. Do not silently increase limits to make a run succeed.

### 3.3 Deployment-machine checklist

- [ ] Node.js 24+ and npm 10+.
- [ ] Git installed and able to create fixture commits.
- [ ] Docker installed, running and able to build Linux images; on Windows, confirm the selected Docker backend works.
- [ ] Cloudflare account with actual access to Workers, Durable Objects, Containers/Sandbox, Artifacts, D1 and R2.
- [ ] A Cloudflare Access application and an approved operator hostname.
- [ ] OpenAI credentials and an available compatible model before the live phase.
- [ ] Narrowly scoped deployment credentials kept outside source control and browser/container environments.
- [ ] Current platform pricing, quotas, SDK compatibility and account entitlements reviewed.

```bash
node --version
npm --version
git --version
docker version
npm ci
npx wrangler --version
npx wrangler login
npx wrangler whoami
npm run doctor
```

`wrangler login` is an interactive option for a developer workstation. For CI, use approved secret storage and a scoped Cloudflare credential instead. Do not print or commit tokens.

---

## 4. Verify the source before provisioning

```bash
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run cloud:bundle
npm run cloud:check
npm audit --registry=https://registry.npmjs.org
npm run release:check
```

Expected boundaries:

- `build` checks local TypeScript and builds the web app.
- `test:e2e` uses the previously built app, port 4311 and fresh `.test-data/`; reserve that port.
- `cloud:bundle` generates fixture/SDK types, checks cloud TypeScript and dry-runs a **Worker-only** configuration. It deliberately omits containers.
- `cloud:check` uses the actual deployment configuration and requires Docker, even for dry-run. It is still not remote execution evidence.
- `release:check` must remain nonzero while evidence gates are open.
- A clean dependency advisory result is not a security audit.

Retain sanitized output with source identity and tool versions. Proposed report path: `docs/evidence/cloud-preflight.md`. Do not copy credentials or raw sensitive environment dumps into reports.

The existing `.github/workflows/ci.yml` includes local checks and a Docker-backed cloud dry-run. It does **not** perform remote deployment or real inference. An actual remote CI result should be retained after authorized source publication; the YAML file alone proves nothing.

---

## 5. Build, inspect and pin the container image

Review:

- `Dockerfile.p0`
- `.dockerignore`
- `packages/validation/harness.mjs`
- `packages/cloud/sandbox.ts`
- `packages/cloud/runtime.ts`

The Dockerfile currently references `node:24.21.0-trixie-slim` and the `cloudflare/sandbox:1.0.0` shim by tag. Tags alone are not immutable supply-chain evidence.

### Procedure

1. Resolve and review the actual base/shim digests using the trusted registries.
2. Pin reviewed base inputs to their real digests as appropriate; never invent digest values.
3. Build and scan the application image using an approved scanner.
4. Run the real Wrangler container build/dry-run.
5. Retain the image build output, vulnerability assessment and deployed registry image digest.
6. After deployment, verify that runtime inspection reports the expected digest and that the protected harness hash matches the generated profile.

Optional local build for inspection:

```bash
docker build --file Dockerfile.p0 --tag changemesh-p0:review .
npm run cloud:check
```

A local Docker image ID is not automatically the deployed registry manifest digest. The current Wrangler configuration builds the `runner` image from a Dockerfile. Follow the installed Wrangler/container schema for any immutable deployment-image configuration; this project does not expose a documented `VALIDATION_IMAGE_DIGEST` setting.

**Stop condition:** `PROFILE_MISMATCH`, a missing runtime `sha256` image identity, or a changed protected harness. Fix and revalidate the image/deployment. Do not weaken the runtime guard to obtain a passing run.

Proposed evidence: `docs/evidence/container-build.md`.

---

## 6. Provision dedicated cloud resources

### 6.1 Review `apps/cloud/wrangler.jsonc`

Do not deploy the supplied placeholders unchanged.

| Setting | Required action |
| --- | --- |
| Worker `name` | Select an approved dedicated deployment name |
| `WORKSPACE_ID` | Choose the controlled workspace identity; match D1 membership |
| `EXECUTION_MODE` | Start with `deterministic` |
| `EXECUTION_ENABLED` | Keep `false` during initial configuration |
| `ACCESS_ISSUER` | Set the exact HTTPS Access team issuer |
| `ACCESS_AUDIENCE` | Set the exact operator application audience |
| D1 `database_id` | Replace the all-zero placeholder with the created database ID |
| D1 `database_name` | Match the selected dedicated database |
| R2 `bucket_name` | Match the selected dedicated evidence bucket |
| Artifacts `namespace` | Confirm availability and deliberate use of a dedicated namespace |
| Assets | Keep `dist/web` build output available before deployment |
| Durable Object migrations | Preserve existing migration history; do not reset tags on a deployed namespace |

Keep binding identifiers such as `MEMBERS`, `EVIDENCE`, `ARTIFACTS`, `PROJECTS`, `EXECUTION` and `DEMO_STORE` consistent with the implementation.

**Smoke-script compatibility warning:** `scripts/cloud-smoke.ts` currently permits Git remotes only under `/git/changemesh-prototype-smoke/`. If you change the configured Artifacts namespace, the smoke script must receive a reviewed, equally strict corresponding change before use. Do not remove the destination allowlist or replace it with an unrestricted URL check.

### 6.2 Create D1 and R2

The following commands use the repository's example resource names. Substitute your reviewed dedicated names consistently if different.

```bash
npx wrangler d1 create changemesh-members --config apps/cloud/wrangler.jsonc
```

Copy the returned database ID into `apps/cloud/wrangler.jsonc`, then:

```bash
npx wrangler d1 migrations apply changemesh-members --remote --config apps/cloud/wrangler.jsonc
npx wrangler r2 bucket create changemesh-evidence --config apps/cloud/wrangler.jsonc
```

Verify the Artifacts namespace entitlement/binding through the current account and platform documentation. Do not assume an unverified Artifacts provisioning CLI command exists.

### 6.3 Seed explicit membership

There is no automatic first-user owner. Use the D1 console or an approved remote SQL workflow to run the following **after replacing the identity and workspace**:

```sql
INSERT INTO memberships (workspace_id, project_id, email, role, enabled)
VALUES ('workspace_p0', 'relayboard', 'owner@example.com', 'owner', 1);
```

Use the email asserted by the authorized Access identity. Create separate controlled identities for role tests:

| Role | Intended authority |
| --- | --- |
| Owner | Policy, provisioning, cleanup and administrative decisions; may also operate/review |
| Builder | Dispatch and prepare work, not reviewer-only publication authority |
| Reviewer | Approve/reject/publish, not dispatch |
| Viewer | Read only |

Protect D1 write access separately. Membership grants are security decisions, not convenience defaults.

### 6.4 Configure Access and route protection

- Protect the operator application and authenticated project API.
- Match the configured issuer and audience exactly.
- Review all reachable hostnames, including any `workers.dev` hostname, not just the custom domain.
- If a public replay is needed, allow only the intended replay surface: `/demo`, `/api/v1/demo`, `/api/v1/demo/files`, and required non-sensitive static assets.
- Do not create broad `/api/*` bypasses or bypass operator/internal routes.
- Confirm denied requests cannot reach private project data or mutate state.

**Existing tooling gap:** `cloud:smoke` and `cloud:publish-demo` send the application `DEMO_UPLOAD_TOKEN` bearer header, but do not currently send Cloudflare Access service-token headers. An Access-protected `/api/internal/*` route may therefore reject the scripts before the Worker receives them. Before using these scripts, implement/review authenticated operator tooling that satisfies both Access and the Worker bearer check, or use an approved authenticated equivalent. Never disable Access to make the script pass. This guide does not claim that service-token support already exists.

### 6.5 Install secrets interactively

```bash
npx wrangler secret put CAPABILITY_SECRET --config apps/cloud/wrangler.jsonc
npx wrangler secret put DEMO_UPLOAD_TOKEN --config apps/cloud/wrangler.jsonc
```

Use distinct cryptographically random secrets of at least 32 characters. The upload token is required for the supplied smoke/upload scripts, not ordinary operator membership. Restrict it to operators.

Install the provider key only when preparing approved live tests:

```bash
npx wrangler secret put OPENAI_API_KEY --config apps/cloud/wrangler.jsonc
```

Never place account/provider credentials in `VITE_*`, browser storage, container environment variables, Git URLs, committed `.env` files, recordings or evidence exports. Local `.env` values used by scripts do not automatically configure Worker secrets.

---

## 7. Deploy disabled, then validate deterministic cloud execution

### 7.1 Initial deployment

Keep execution disabled and mode deterministic. With costs/configuration approved:

```bash
npm run cloud:bundle
npm run cloud:check
npm run cloud:deploy
```

`cloud:deploy` builds the web app and deploys the Worker; the preceding cloud checks are separate required steps.

Record the deployment URL, Worker version, source commit or source archive identity, image digest, binding names and configuration. Do not record secret values.

Verify:

- Access sign-in and explicitly seeded membership work.
- The correct app assets load.
- The health endpoint `/api/v1/health` reports the expected cloud mode and disabled state, when accessed under the configured route policy.
- Disabled execution cannot provision or start work.
- Unauthorized and wrong-role requests are rejected.

A healthy HTTP response is not evidence of functional Git, containers or inference.

### 7.2 Enable deterministic execution

Set these Worker vars in the reviewed configuration:

```json
{
  "EXECUTION_MODE": "deterministic",
  "EXECUTION_ENABLED": "true"
}
```

This is a **vars fragment**, not a replacement Wrangler file. Redeploy:

```bash
npm run cloud:deploy
```

### 7.3 Exercise the complete workflow

1. Sign in as an authorized owner.
2. Select **Create RelayBoard template** and wait for actual repository readiness.
3. Inspect the versioned contract, criteria, bounded paths and three tasks.
4. Confirm a run; verify separate real Artifacts forks and execution identities.
5. Capture attempt IDs, pinned base OIDs, checkpoints and candidate OIDs.
6. Interrupt an attempt after its checkpoint, queue a replacement and confirm the old generation loses authority.
7. Save/rehearse the original-fragments weave, retaining the expected CSV conflict.
8. Explicitly select fixture resolution and rehearse the alternative.
9. Confirm original fragments and the conflicting trial remain retained.
10. Review the exact resolved integration's diff, evidence, provenance, image and profile identities.
11. Approve the exact integration commit.
12. Publish as a separate decision and inspect the resulting canonical head and receipt.
13. Verify the receipt survives coordinator restart/reload and duplicate requests do not create duplicate publication.
14. On a separate controlled test, exercise the reviewed forward-only revert of the current receipt.
15. Run owner **Clean idle resources** and inspect actual platform resources.

The resolver is a versioned deterministic fixture, not a general semantic merge agent. Do not claim live-model collaboration from this phase.

Proposed evidence: `docs/evidence/cloud-deterministic-workflow.md`.

---

## 8. Prove remote Git expected-head behavior and recovery

### 8.1 Disposable Artifacts smoke

First resolve the Access-authentication tooling and namespace constraints described above.

Set `CHANGEMESH_CLOUD_URL` to the approved HTTPS operator endpoint and securely provide the same `DEMO_UPLOAD_TOKEN` configured in the Worker. The scripts can load these from an uncommitted `.env`. Avoid putting secrets into shell history.

Then, after spending approval:

```bash
npm run cloud:smoke -- --confirm-spend
```

The existing script exercises:

- Disposable repository creation and initial Git seed.
- Fork creation and pinned commit/file availability.
- Guarded expected-value advancement.
- Rejection of a stale expected-value push.
- Remote-head reconciliation.
- Cleanup attempt.

Its success message is:

```text
PASS create, seed, fork, pinned read, guarded advancement, stale-head refusal, and head reconciliation.
```

Retain the actual sanitized output. Do not copy this example into evidence as if it were a result.

### 8.2 Additional failure-injection tests are mandatory

The smoke script **does not** inject a lost publication response into the authoritative project workflow. Separately test:

- A canonical head changes after review: stale publication must not overwrite it.
- Remote Git advancement succeeds but the publisher loses the response: reconcile the real head and retain one logical receipt.
- A coordinator restarts while a publication reservation is pending: authority and reconciliation remain consistent.
- A repeated publication command does not cause duplicate logical publication.
- Partial repository provisioning and cleanup failures preserve generated identities for investigation/retry.

Use dedicated synthetic resources and a reviewed fault-injection method. Do not disrupt another project or fabricate success. If test instrumentation needs to be added, review it as code; no complete remote fault-injection runner is claimed here.

If cleanup fails, stop creating more smoke repositories. Inspect the retained disposable names and use the authenticated `/api/internal/artifacts-smoke` cleanup operation with JSON `{"operation":"cleanup"}`. Account for partially created resources; cleanup itself can fail and may need careful manual reconciliation.

Proposed evidence: `docs/evidence/remote-git-recovery.md`.

---

## 9. Complete deployed security testing before real inference

Run only authorized tests against dedicated resources. Keep secrets and exploit-sensitive raw logs out of public reports.

| Test area | Required result |
| --- | --- |
| Access authentication | Invalid issuer/audience/signature, expired tokens and missing identity are rejected |
| D1 membership | Disabled, missing and cross-workspace/project membership cannot authorize operations |
| Roles | Viewer cannot mutate; builder cannot acquire reviewer-only authority; reviewer cannot dispatch |
| Callback capabilities | Expired, cross-attempt, cross-project and stale-generation callbacks are rejected |
| Duplicate callbacks | Idempotent results do not renew authority or duplicate side effects |
| Egress | Public internet, localhost, metadata/private-network targets and redirects are denied except exact approved Git grants |
| Git grants | Wrong repository/path/method, expired grants and canonical writes from attempts are rejected |
| Credential isolation | No provider/account/canonical credentials appear in model context, containers, logs or snapshots |
| Runtime isolation | Controlled container/VM escape and unsafe execution probes cannot cross trust boundaries |
| Cancellation | Authority is revoked during Git/inference; a failed stop is surfaced, not hidden |
| Validation | Forged runner verdicts, changed harnesses, missing/tampered evidence and substituted commits cannot pass review/publication |
| Publisher boundary | Publisher never runs repository code and cannot publish without the bound approval/reservation |
| Persistence/recovery | Restart, partial provisioning and lost responses preserve safe authority and durable receipts |
| Public replay | Anonymous endpoints are read-only/rate-limited and cannot access operator/internal APIs |
| Emergency switch | Disabled execution stops new dispatch/publication and attempt grant renewal; active authority is canceled by alarms |

A UI screenshot or passing local policy unit test is not enough. Retain test method, expected/actual result, timestamps, deployment/source/image identity and remediation/retest evidence.

Any critical authority, isolation or evidence-integrity failure blocks live enablement and release.

Proposed evidence: `docs/evidence/remote-security-review.md`.

---

## 10. Enable three genuinely concurrent model attempts

Only continue after deterministic remote execution, publication recovery and deployed safety checks pass.

### 10.1 Prepare a fresh controlled workspace

The cloud implementation uses the fixed project ID `relayboard` within `WORKSPACE_ID`; there is no general multi-project import wizard or documented cloud reset command.

For independent runs, use reviewed fresh workspace identities or isolated dedicated deployments, seed matching membership, and retain a resource inventory for every trial. Changing `WORKSPACE_ID` is not cleanup: prior repositories, evidence and Durable Object state may remain. Do not delete old state casually or reapply already integrated fixture patches and call the result a fresh trial.

### 10.2 Configure the provider and limits

Install `OPENAI_API_KEY`, then add/update:

```json
{
  "EXECUTION_MODE": "live",
  "EXECUTION_ENABLED": "true",
  "OPENAI_MODEL": "REPLACE_WITH_APPROVED_AVAILABLE_MODEL",
  "LIVE_TOKEN_LIMIT": "192000"
}
```

This is an illustrative vars fragment, **not an approved budget**. At default reservations, 192,000 supports three initial simultaneous attempts only if no budget is already consumed/reserved; it leaves no full extra attempt reservation for a retry. Choose the actual limit through owner approval.

The adapter targets `https://api.openai.com/v1/chat/completions`. Verify model compatibility with the implementation's structured-output behavior; do not assume an arbitrary model or provider proxy will work.

```bash
npm run cloud:bundle
npm run cloud:check
npm run cloud:deploy
```

### 10.3 Evidence required

- Three separate attempt/container/fork identities on the same pinned starting contract/base.
- Real provider requests and actual overlapping attempt intervals, not animated cards or scripted providers.
- Model ID, adapter/source identity, policy, reservations and measured usage.
- Retained checkpoints and cancellation/replacement results where tested.
- Admitted immutable candidates and observed changed paths.
- Exact combined integration validation, approval and receipt.
- All failures/retries and remaining budget.

If the model fails, retain the failure. Do not silently substitute deterministic patches and label them live output.

Proposed evidence: `docs/evidence/live-three-way-concurrency.md`.

---

## 11. Run five paired live benchmark trials

The existing command:

```bash
npm run benchmark -- --samples 5
```

runs a **local deterministic fixture benchmark**, not the required live cloud benchmark. It must not be relabeled as live evidence. A reviewed live-trial operator procedure or additional harness is still required.

### Trial design

Run at least five pairs: **five sequential runs and five concurrency-three runs**, each on fresh controlled state.

Keep constant within each pair:

- Fixture and pinned base.
- Contract, task scope and acceptance profile.
- Model/provider configuration and attempt policy.
- Image and source versions.
- Human review procedure and resolution rules.

Record setup/cold-start conditions separately, rotate trial ordering where practical, retain failures, and do not select only successful fast runs. Budget for actual attempts, retries, storage and review rehearsals before starting.

### Suggested result table

| Pair | Mode | Workspace/deployment | Base OID | Model | First candidate | Queue/startup | Human review | Receipt time | Tokens | Provider cost | Cloud cost | Retries/failures | Receipt |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Sequential | | | | | | | | | | | | |
| 1 | Parallel 3 | | | | | | | | | | | | |

Repeat through pair 5. Define the time origin and end event for every timing metric. Mark costs as estimated or reconciled; unknown values stay unknown, not zero. Preserve raw timing/usage evidence privately where needed and publish sanitized summaries.

Report medians, spread, sample size and uncertainty. A five-pair result is not a production latency guarantee. Separate inference time, coordination overhead, queueing, cold starts and human review. Do not claim a speedup unless the actual comparable data supports it.

Proposed evidence: `docs/evidence/live-benchmark.md` plus a sanitized machine-readable results file.

---

## 12. Verify installation independently

An independent person must use a clean machine/environment without inherited `node_modules`, `.data`, credentials or unpublished setup knowledge.

They should:

1. Obtain the exact proposed release source/tag.
2. Follow `README.md` without undocumented assistance.
3. Install dependencies and run `doctor`, typecheck, tests, build and browser tests.
4. Complete the local contract-to-receipt demonstration.
5. Verify the cloud guide/configuration prerequisites without accidentally authorizing costs.
6. If cloud reproducibility is claimed, separately follow the approved cloud path with explicitly authorized credentials and budget.
7. Record OS/tool versions, source identity, commands, failures, corrections and final outcome.

A clean local fixture directory on the original developer's machine does not qualify. Fix instructions and repeat affected steps if the independent tester discovers missing requirements.

Proposed evidence: `docs/evidence/independent-installation.md`.

---

## 13. Prepare the final release package

### 13.1 Eligibility and legal review

Recheck the **current official rules and form**, not just the PRD summary:

- [Competition overview](https://www.cloudflare.com/git-competition/)
- [Official rules](https://www.cloudflare.com/documents/build-next-gen-git-platform-competition-terms.pdf)
- [Submission form](https://www.cloudflare.com/git-competition/submit/)

The supplied PRD records the following baseline; it has **not been independently reverified for this guide**:

- Legal US/Canadian residence, age eighteen or older, and additional exclusions.
- Deadline: **14 October 2026, 23:59 PDT**, equivalent to **15 October 2026, 14:59 UTC+8**.
- Required use of Workers and Artifacts.
- Permitted licenses: MIT, Apache-2.0, BSD-2-Clause or BSD-3-Clause.
- One submission per entrant; manual entry.
- Finalist presentation/physical-attendance conditions on 21 October in San Francisco.
- Submissions are nonconfidential.
- MP4/WebM/MOV uploads with a recorded 2 GiB maximum.

Treat every rule/date/format as subject to official confirmation. An eight-minute recording is a **PRD proposal**, not an independently verified official duration requirement.

Owner checklist:

- [ ] Eligibility and any team-residency ambiguity reviewed with the organizer if needed.
- [ ] Ownership and publication rights for source, assets, documentation and supplied PRDs confirmed.
- [ ] Proposed Apache-2.0 license approved; `LICENSE`, `NOTICE` and `THIRD_PARTY_NOTICES.md` reviewed.
- [ ] Dependencies and required notices reviewed for compatibility.
- [ ] Public materials contain no confidential code, credentials or unauthorized personal data.
- [ ] Required platform usage genuinely exercised and accurately described.

Proposed evidence: `docs/evidence/eligibility-rights-license.md`, with sensitive personal evidence retained privately rather than committed.

### 13.2 Source release checklist

- [ ] Actual source repository established and accessible to intended reviewers; this folder must not be assumed to already have Git history or a remote.
- [ ] `.env`, `.data`, logs, credentials and private reports excluded from publication.
- [ ] README matches real commands and observed behavior.
- [ ] Architecture, threat model, setup, environment template, fixture and limitations included.
- [ ] Test, benchmark and cleanup instructions are accurate.
- [ ] Live, deterministic and replay claims clearly separated.
- [ ] Remote CI result retained after authorized publication.
- [ ] Release source reviewed and tagged; do not reuse a tag for changed code.
- [ ] Independent installation references the matching source.

Once an authorized Git repository and release commit exist, an example tag command is:

```bash
git tag -a v0.1.0-rc.1 -m "ChangeMesh reviewed release candidate"
```

Do not push source/tags until the owner approves the destination and publication scope. A tag is not a deployment and does not certify the gates.

### 13.3 Demonstration recording requirements

Prepare a recording that follows one contract through the actual product:

1. Explain shared intent and show the controlled RelayBoard starting point.
2. Show three real overlapping attempts with visible timing and separate workspaces.
3. Show a retained checkpoint and replacement, including revoked old authority.
4. Show overlapping CSV candidates and the original conflict.
5. Explicitly identify the deterministic fixture resolution; show its bounded protected checks.
6. Inspect the exact diff, evidence and approval target.
7. Show approval and publication as separate decisions.
8. Open the durable receipt and inspect the canonical commit.
9. Summarize actual cloud usage, measured benchmarks, limitations and run instructions.

Use persistent labels distinguishing **LIVE MODEL**, **DETERMINISTIC FIXTURE**, and **RECORDED REPLAY**. Disclose removed waiting time. Match the recording to the release tag and document any subsequent fixes. Check the final file in a standard video player, including audio, captions/readability, format and official upload limits.

This section specifies recording acceptance; it does not create or render a video.

### 13.4 Optional public replay

A public replay is useful presentation material, but it is **not** evidence that a viewer can execute live cloud work.

The current upload script reads a running **local controller**, not the cloud project. It exports a snapshot and exactly four files:

- `src/export.ts`
- `src/empty-state.ts`
- `README.md`
- `tickets.json`

Before uploading:

1. Complete the local fixture and keep its controller running on port 4310, or configure `PORT`.
2. Inspect the full snapshot and all four files, including events, messages and provenance, for secrets/private data.
3. Provide `CHANGEMESH_OPERATOR_TOKEN` locally if the local API requires it.
4. Configure the approved HTTPS cloud URL and upload secret.
5. Resolve the Access-authentication tooling gap described in Section 6.
6. Obtain explicit public-upload approval.

```bash
npm run cloud:publish-demo -- --confirm-public
```

The script checks that exported files share the snapshot's canonical OID. It is not a universal secret scanner. Verify the replay is read-only, rate-limited and isolated from operator routes. Do not describe this locally sourced replay as a deployed live-model result.

### 13.5 Human submission

Prepare the verified form fields: team/contact information, project vision, actual Cloudflare usage, source URL, run instructions, demo/video and required declarations.

Before submitting:

- [ ] All technical release gates have real passing evidence.
- [ ] Owner approved eligibility, licensing and public materials.
- [ ] Source/tag and demo links work for the intended audience.
- [ ] Recording matches the source and the official form accepts the file.
- [ ] No unsupported claims about live execution, safety or benchmarks remain.
- [ ] A human reviews and submits the form before the confirmed deadline.
- [ ] Submission confirmation and timestamp are retained securely.

The final ledger gate includes **actual submission**. It remains open while the package is merely prepared, even if it is otherwise ready to submit.

---

## 14. Close the evidence ledger honestly

`docs/release-evidence.json` currently contains two recorded verified gates and eight open gates.

| Open gate ID | Evidence required before verification |
| --- | --- |
| `container-build` | Actual build, scan assessment, immutable image identity and runtime/harness confirmation |
| `remote-cloud-git-recovery` | Remote deployment/workflow plus stale-head and lost-response/restart recovery results |
| `live-three-way-concurrency` | Three real overlapping provider attempts with identities, usage and validated outcome |
| `remote-security-review` | Deployed role, capability, egress, isolation, cancellation and evidence-integrity tests |
| `live-benchmark-five-paired-runs` | Five real sequential/parallel pairs, raw results, costs/retries and uncertainty |
| `independent-installation` | Independent clean-machine report tied to the release source |
| `eligibility-rights-license` | Owner decision and sanitized rights/license/eligibility review |
| `tagged-demo-publication-submission` | Matching tag/demo, approved publication and actual human submission confirmation |

For each gate:

1. Perform the test or decision.
2. Review the real outcome and fix/retest failures.
3. Add an actual sanitized report under `docs/evidence/`.
4. Update that gate's `reason` and `evidence` paths.
5. Set `status` to `verified` only when the complete requirement is satisfied.
6. Update `docs/verification.md`, `docs/limitations.md`, `docs/release-gates.md` and README claims consistently.
7. Run:

```bash
npm run release:check
```

Example **shape only**, not a result to copy without evidence:

```json
{
  "id": "container-build",
  "status": "verified",
  "reason": "Reviewed actual build and deployed immutable image evidence.",
  "evidence": ["docs/evidence/container-build.md"]
}
```

The checker validates ledger structure and evidence-file existence. **It does not validate the truth, completeness, independence or freshness of a report.** Empty files, this guide, copied success messages and screenshots alone do not satisfy technical gates.

### Suggested evidence-report template

```markdown
# Gate / test name

- Status: PASS / FAIL / BLOCKED
- Operator and reviewer:
- UTC start/end:
- Source commit/tag or archive identity:
- Deployment version / workspace:
- Container image and validation profile digests:
- Tool/model/policy versions:
- Approval/budget reference:

## Preconditions and scope
## Exact procedure
## Expected result
## Actual result and sanitized evidence references
## Failures, remediation and retest
## Resource cleanup and remaining costs
## Limitations and reviewer decision
```

Proposed report paths in this guide are **not existing evidence attestations**; create them only as actual work is performed.

---

## 15. Emergency stop, recovery and cleanup

### Emergency procedure

1. Pause dispatch and prevent new publication through operator controls where available.
2. Set `EXECUTION_ENABLED` to `false` in the reviewed deployment configuration and deploy it.
3. Verify new execution/publication and attempt grant renewal are denied; inspect active authority and alarm-driven cancellation.
4. Confirm actual container termination. A canceled UI status is not proof that the process has stopped.
5. Preserve pending publication reservations, canonical-head observations and evidence for controlled reconciliation.
6. Rotate compromised credentials/membership/Access policy as appropriate.
7. Inspect billing and resource inventory; do not assume disabling dispatch makes cost zero.

A reserved publication may already have an uncertain remote outcome. Do not delete its state or blindly retry a push. Reconcile the actual canonical head and receipt first.

### Safe code rollback

For the controlled fixture, use a new reviewed forward-only revert of the current receipt. Do not erase canonical history or assume a Git revert reverses external side effects/migrations.

Rolling back a Worker version is a separate operational decision. Confirm Durable Object storage/schema and D1 migration compatibility before reverting application code. Do not promise that platform rollback automatically reverses persisted state.

### Resource cleanup

- Use owner **Clean idle resources** after execution has stopped and pending publication is reconciled.
- Referenced candidates, checkpoints, integrations and canonical history are intentionally retained.
- Record every trial workspace, Artifacts repository, Worker, container resource, D1 database, R2 bucket/object set and Access application.
- Inspect resources after timeouts, partial provisioning and cleanup errors.
- For full teardown, first export/retain approved evidence, then delete only the dedicated resources with explicit owner authorization.
- Verify deletion and billing independently in each service.

Deleting the Worker does not prove Artifacts, R2, D1 or container-associated resources were removed. `npm run teardown -- --confirm-local` deletes local test/demo state only; it is **not cloud teardown**.

---

## 16. Troubleshooting and stop conditions

| Symptom | Likely check / safe next action |
| --- | --- |
| `cloud:check` cannot launch Docker | Start the correct Docker backend and rerun; Worker-only bundle is not a substitute |
| D1 binding/membership fails | Verify actual database ID, migration, workspace/project identity and approved email |
| Access login loop or unauthorized API | Verify issuer, audience, hostname/path policy and identity; do not bypass authentication |
| Smoke/upload gets login redirect or forbidden | Check Access service authentication and the distinct Worker upload bearer token |
| Smoke rejects Artifacts remote | Check dedicated namespace versus the script's exact allowlist |
| `EXECUTION_DISABLED` | Intentional safety switch; enable only after approval and prerequisite checks |
| `BUDGET_CONFIGURATION` | Verify explicit numeric `LIVE_TOKEN_LIMIT` in the supported range |
| `BUDGET_EXCEEDED` | Compare remaining budget with all in-flight reservations; obtain approval before any increase |
| `PROFILE_MISMATCH` | Verify image digest and protected harness identity; never remove the guard |
| Repository/fork not ready | Inspect retained generated identity and bounded retry state before provisioning again |
| Stale review/head rejection | Refresh and rebuild/review against the new exact head; do not force past staleness |
| Missing/tampered R2 evidence | Block publication and investigate; do not synthesize passing evidence |
| `cleanup.required` / failed stop | Inspect actual remote containers/repos; canceled UI state is insufficient |
| Provider failure/invalid JSON | Record bounded failure and charged usage; verify supported model behavior |
| `release:check` exits 1 | Inspect the open gates; this is expected until all requirements are evidenced |

## Final definition of done

- [ ] Actual container image built, reviewed and identified immutably.
- [ ] Real cloud workflow completes from intent to durable receipt.
- [ ] Remote expected-head and uncertain-outcome recovery proven.
- [ ] Deployed security boundaries tested without critical unresolved failures.
- [ ] Three real concurrent model attempts verified.
- [ ] Five paired live benchmark trials recorded honestly.
- [ ] Independent clean-machine installation verified.
- [ ] Owner approves eligibility, rights, license and publication.
- [ ] Source tag, recording, public materials and documentation agree.
- [ ] Human submission completed and confirmation retained.
- [ ] Evidence ledger has no open gates, with substantive reviewed reports.
- [ ] Retained resources, ongoing costs, incident controls and final cleanup ownership are documented.

**Until these requirements are met, describe ChangeMesh as a local working prototype with an implemented but not fully verified cloud execution path—not a 100%-complete release.**
