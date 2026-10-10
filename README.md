# ChangeMesh

**Independent work. Shared intent.**

ChangeMesh organizes parallel coding work around a versioned change contract, not unexplained branches. Independent attempts produce immutable fragments. A reviewer rehearses alternative integrations, inspects controller-owned checks, approves an exact commit, and receives a durable publication receipt.

## What you can run today

A complete **local deterministic workflow** using real Git, plus an **implemented but remotely unverified Cloudflare/live-agent execution path**.

- **Mesh, Work, Review, History and Settings**, with responsive navigation, keyboard access, repository browsing and JSON exports.
- **Named projects** with independent histories. Choose **RelayBoard** (CSV exports) or **RouteKit** (URL utilities); switching never resets existing work.
- Reviewed, declarative project profiles supply source, task scopes, deterministic patches and protected observations. The runner is no longer hard-coded to three CSV task kinds.
- Limits of **128 tasks, 16 concurrent attempts and 32 selected candidates**, subject to execution/token capacity. Tests exercise eight independent Git attempts with a custom profile; these are limits, not a throughput guarantee.
- Immutable context, dependency checks, leases, interruption, checkpoint handoff, explicit supersession and forward-only reviewed reverts.
- **Rendezvous signals** discuss shared-file assumptions without changing authority. **Weaves** retain alternative fragment combinations and real Git rehearsal outcomes without moving main.
- Explicit fixture resolution **or editable replacement files for observed conflicts**, with actor/digest provenance and fresh validation.
- Exact approval and publication are separate actions. Expected-head protection, durable publication reservations and reconciliation prevent unreviewed updates and duplicate receipts.
- Self-hosted fonts, read-only replay, optional local bearer authentication, loopback/origin/host guards, and browser/accessibility regressions.

**Evidence boundary:** local workers apply reviewed fixture patches. They do not infer, negotiate or adapt to discussion. Separate repositories and local VM checks are **not an OS security sandbox**. Reviewed dependency-free pure-TypeScript profiles are supported; arbitrary/private repository import and package installation are not.

The Cloudflare implementation uses **Workers, Durable Objects, Artifacts, Containers/Sandbox, Access, D1 and R2**, with an OpenAI structured-action adapter and observed provider-request timing. Compilation is not execution evidence. **No real container build, deployed workflow or model run has been verified here.** Docker, Cloudflare access, configured resources and approved spending remain prerequisites. Eligibility, licensing/publication rights, public source and human submission also remain owner gates.

## Run locally

Install **Node.js 24+**, **npm 10+** and **Git** on PATH. No Docker, model key or paid cloud service is needed.

```sh
npm ci
npm run doctor
npm run dev
```

Open **http://127.0.0.1:5173**. The API uses port **4310**. First launch creates RelayBoard with three queued tasks. Data stays under `.data/`; named projects use `.data/projects/<project-id>/` and `projects.json` retains the project catalog.

For the built app, served directly by the local controller:

```sh
npm run build
npm start
# Open http://127.0.0.1:4310
```

Optional settings are documented in `.env.example`. `CHANGEMESH_OPERATOR_TOKEN` protects operator routes; enter it in the connection screen or Settings. `CHANGEMESH_READ_ONLY=1` disables local commands server-side. Do not put secrets in `VITE_*` variables.

## Try the complete loop

1. **Work → View contract:** inspect accepted outcomes and source scope.
2. **Start a run → Confirm & run:** workers produce candidates in separate Git repositories. Open a task to inspect its context and checkpoint.
3. Optional handoff: interrupt an attempt **after a checkpoint appears**, queue its replacement, and confirm queued work. The prior generation is fenced.
4. **Mesh:** save **Original fragments**, then **Rehearse**. The two overlapping patches deliberately conflict; main stays unchanged.
5. Save another weave with the labeled **fixture resolution**. Rehearse and compare the retained outcomes. Alternatively, **Review → Resolve explicitly** opens complete replacement files for the actual conflict.
6. Open the chosen trial. Inspect **Diff**, **Evidence** and **Provenance**. Each bundled combined profile has twelve protected observations.
7. **Approve `<commit>`**, then **Publish `<commit>` to main**. Approval cannot float to different code, policy, contract or evidence.
8. Open its receipt in **History**. Use the project picker to create a separate RouteKit project and repeat the lifecycle without resetting RelayBoard.

Standard Git still works:

```sh
git --git-dir=.data/repositories/canonical.git log --oneline
git --git-dir=.data/repositories/canonical.git show main
npm run export -- changemesh-run.json --project relayboard
```

For a named project, inspect `.data/projects/<id>/repositories/canonical.git`. Do not reapply already-integrated patches to pretend a completed run is fresh. Create another project instead. To delete **all local workspace data**, stop the controller, export what you need, then run `npm run teardown -- --confirm-local`. This never deletes cloud resources.

## Verify and reproduce the demo

```sh
npx playwright install chromium
npm run verify:local
# Individual commands remain available:
npm test
npm run test:e2e
npm run cloud:bundle
npm run benchmark -- --samples 5
```

`verify:local` records commands, durations, logs and a normalized implementation digest under `release/`. Browser tests use their own controller on port 4311 and fresh `.test-data/` state. A previously built web bundle is required for a direct `test:e2e` invocation.

```sh
npm run demo:record              # captioned, approximately six-minute local recording
npm run demo:check               # check both standalone read-only replays
npm run demo:replay              # http://127.0.0.1:4324/demo
npm run release:package          # local draft source archive; no upload
npm run release:clean-install    # fresh extraction + npm ci/build/tests on this machine
npm run release:check            # intentionally nonzero while external gates are open
```

Generated artifacts live in ignored `release/`: `demo-local.webm`, recording metadata, screenshots, a standalone `replay/` folder and `changemesh-draft-source.zip`. The replay needs only Node 24, not npm dependencies, Git or Internet access. A short `demo:record -- --seconds 40` run is explicitly a **preview**, not the required competition-length video. Packaging requires a fresh passing local report for the current code.

A clean extraction on this machine is **not** an independent-person installation. The captioned local video is **not** evidence of cloud or live-model execution, and is not automatically approved for publication.

## Cloud execution and the competition entry

Follow [cloud setup](docs/cloud.md), not a Worker-only deployment shortcut:

```sh
npm run cloud:preflight
npm run cloud:container-check  # needs a running Docker engine
# Configure actual resources, secrets and finite approval before these:
# npm run cloud:deploy -- --confirm-spend
# npm run cloud:exercise -- --project relayboard-cloud-test --inject-lost-response --confirm-spend
```

`cloud:bundle` intentionally omits containers only from a temporary **dry-run** configuration. `cloud:container-check` builds and executes the real image locally. Neither establishes deployed behavior. The authenticated exercise records exact-head publication, observed image/R2 evidence and optional deliberate post-push response loss; live mode also requires successful real provider requests. Scripts never silently approve a review or substitute a fixture for live conflicts.

[Entry draft and submission checklist](docs/competition-entry.md) · [Release gates](docs/release-gates.md) · [Verification](docs/verification.md)

## Project layout

```text
apps/web/                 React + Vite product UI
apps/api/                 Local API, project routing and process ownership
apps/cloud/               Worker, bindings, migrations, guarded smoke/replay
packages/projects/        Reviewed profile schema and project catalog
packages/domain/          Records, scopes, coordination and measured intervals
packages/coordinator/     Shared authority, local workspace, leases and recovery
packages/cloud/           Durable coordinator, chunked state, containers, Git egress
packages/repositories/    Local Git runtime and Artifacts adapter
packages/runner/          Bounded live loop and OpenAI adapter
packages/validation/      Protected observation harness and separate oracle
fixtures/                 RelayBoard and RouteKit synthetic source
scripts/                  Verification, deployment guards, recording and packaging
tests/                    Git workflows, API/security, profiles, browser regressions
docs/                     Architecture, profiles, setup, evidence and release gates
```

[Profiles](docs/project-profiles.md) · [Mesh room](docs/mesh-room.md) · [Architecture](docs/architecture.md) · [Threat model](docs/security.md) · [Protocol](docs/protocol.md) · [Limitations](docs/limitations.md)

Apache-2.0 remains the **proposed** project license until the owner confirms rights. Supplied PRD documents are not automatically relicensed and are excluded from the generated source archive. Nothing has been published externally or submitted to the competition by these local tools.
