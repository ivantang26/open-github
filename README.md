# ChangeMesh

**Independent work. Shared intent.**

ChangeMesh coordinates coding work around a versioned change contract, rather than a collection of unexplained branches. Independent attempts produce immutable candidates; a reviewer combines them, inspects protected checks, approves an exact commit, and receives a durable integration receipt.

## A different collaboration model

The **Mesh room** is now the default workspace:

- **Agent streams** fan out from one shared intent, showing actual attempts and immutable fragments rather than a race between branch names.
- **Rendezvous threads** let people and bounded agent tools discuss shared-file assumptions before integration. A note never grants authority or changes the contract.
- **Weaves** save alternative combinations of fragments. Rehearse them in real Git without moving main; retain a conflicting future beside a validated one, then review the exact trial you choose.

Start a run, save an **Original fragments** weave, rehearse it, then save another with the **CSV fixture resolution** enabled. Compare the two outcomes. The local workers are explicitly deterministic; they broadcast scripted intentions rather than pretending to converse through a real model.

See [the Mesh room guide](docs/mesh-room.md) for the model, limits, commands and safeguards.

## What is built

A runnable **local deterministic implementation**, plus an **implemented but remotely unverified cloud P0 execution path**, based on the supplied PRDs:

- React workspace with **Mesh, Work, Review, History, and Settings**, task drawers, contract revisions, repository browsing, keyboard navigation, responsive layouts, and JSON exports.
- Three concurrent deterministic workers in **separate, real Git repositories**. The interface never represents these as live models.
- Versioned contracts, bounded tasks, dependency validation, execution caps, application leases, interruption, and checkpoint handoff.
- Observed changed-path admission, a reproducible CSV text conflict, explicitly requested fixture resolution, and protected behavior checks from a fresh clone of the exact integration commit.
- Separate approval and publication actions; approval binds code, expected head, selected candidates, contract, policy, and evidence.
- Atomic local Git expected-head updates, durable publication reservations, restart reconciliation, and one receipt per operation.
- Read-only demo API, optional operator bearer token, loopback binding, origin/host guards, and automated safety tests.
- Authoritative cloud Durable Object coordination, independent Artifacts forks, container runtime, scoped Git egress, OpenAI structured-output adapter, token envelopes, Access/D1 roles, R2 evidence, and a separate trusted publisher.
- Explicit supersession, dependency queueing, callback capabilities, multi-commit integration, resolution provenance, and reviewed forward-only reverts.
- A **separate read-only cloud replay**, plus opt-in Artifacts smoke and deterministic benchmark scripts.

**Not submission-ready:** the cloud implementation has not been deployed or exercised remotely. Docker is unavailable, and account/provider credentials plus an approved finite spending budget are still required. No live-model run has occurred. See [known limitations](docs/limitations.md) and the [release gates](docs/release-gates.md). Local Git repositories are workspace separation, **not a security sandbox**. Do not execute arbitrary or private source with this prototype.

## Run locally

Prerequisites: **Node.js 24+**, **npm 10+**, and **Git** on PATH. Tested on Windows with Node 24.21.0; macOS/Linux are intended but have not had an independent fresh-install trial. No Docker, model key, or paid cloud service is needed for local mode.

```sh
npm ci
npm run doctor
npm run dev
```

Open **http://127.0.0.1:5173**. The API listens on `127.0.0.1:4310`. Initial launch creates the RelayBoard fixture and three queued tasks. Data persists under `.data/`.

For the production web bundle, served by the local controller:

```sh
npm run build
npm start
# Open http://127.0.0.1:4310
```

Use `.env.example` as an optional template for `.env`. Setting `CHANGEMESH_OPERATOR_TOKEN` protects operator routes; enter the same token in the connection screen or Settings. `CHANGEMESH_READ_ONLY=1` disables all local commands server-side.

## Try the complete loop

1. **Work → View contract:** inspect the three criteria and bounded file scope.
2. **Start a run → Confirm & run:** three deterministic attempts work in separate repositories. Open a task to see its context, progress, and checkpoint.
3. Optional handoff: interrupt an attempt **after its checkpoint appears**, queue its replacement, then run queued tasks. The new generation resumes the referenced commit and the old attempt is fenced.
4. **Review → Build integration:** select all three candidates. The two CSV patches deliberately conflict.
5. **Resolve fixture, preserve both:** a new integration is built; original candidates and the conflict trial remain intact.
6. Inspect **Diff**, **Evidence**, and **Provenance**. The combined fixture currently has twelve protected checks.
7. **Approve `<commit>`**, then **Publish `<commit>` to main**. These are distinct human decisions.
8. **History:** open the receipt and export the manifest. Inspect the result with standard Git:

```sh
git --git-dir=.data/repositories/canonical.git log --oneline
git --git-dir=.data/repositories/canonical.git show main
```

Do not restart a completed fixture by reapplying already integrated patches. To reset, stop the controller, export anything you need, and run:

```sh
npm run teardown -- --confirm-local
npm run dev
```

## Verify

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run cloud:bundle
# Requires Docker; builds the real container as well:
# npm run cloud:check
npm run benchmark -- --samples 5
npm run release:check # intentionally nonzero while release gates are open
npm audit --registry=https://registry.npmjs.org
```

`cloud:bundle` generates SDK types, checks cloud TypeScript and dry-runs the Worker with containers omitted from a temporary check-only configuration. `cloud:check` uses the actual deployment configuration and requires Docker even for dry-run. Neither is remote integration evidence. See [cloud setup](docs/cloud.md) for the gated deployment procedure. `test:e2e` starts its own controller on port 4311 with fresh data under `.test-data/` and uses the previously built web bundle.

[Verification report](docs/verification.md) · [Architecture](docs/architecture.md) · [Threat model](docs/security.md) · [Cloud setup](docs/cloud.md) · [Agent protocol boundary](docs/protocol.md)

## Project layout

```text
apps/web/                 React + Vite workspace
apps/api/                 Local HTTP API and process ownership
apps/cloud/               Worker entrypoint, bindings, migrations, gated smoke/replay
packages/domain/          Records, schemas, collaboration projections, exact-review tuple
packages/coordinator/     Shared authority, persistence, leases, outbox, recovery
packages/cloud/           Durable coordinator, containers, Git egress, hosted API
packages/repositories/    Local Git store and generated-type Artifacts adapter
packages/runner/          Deterministic patches, bounded live loop, OpenAI adapter
packages/validation/      Protected observation harness and independent oracle
fixtures/relayboard/      Dependency-free synthetic TypeScript repository
scripts/                  Doctor, export, teardown, gated cloud smoke/upload
tests/                    Domain, Git workflow, API security, browser tests
docs/                    Architecture, setup, limitations, release gates
```

Apache-2.0 is the proposed project license from the PRD; confirm ownership and publication rights before making an entry or publishing the supplied PRD documents. No repository has been uploaded and no competition entry has been submitted.
