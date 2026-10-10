# Verification report — local prototype 0.2.0

Recorded **2026-10-07**. These are observed local results, not deployed-cloud, real-model, independent-person or legal attestations. Both supplied PRDs remain unchanged.

## Source and environment

- Normalized implementation SHA-256: `d45c4a98f3142c175ffeea34b8db413e2c72546b7136c11c780ea10590b14cde`.
- Base commit: `cf4c2c552b422b1f24a9921678a012237123bd53`. The demonstrated changes are **uncommitted**; there is no new release tag. Reports include per-file hashes rather than pretending that the base commit contains these changes.
- Windows; Node **24.21.0**; npm **11.21.0**; Git **2.55.0.windows.2**. Vite **8.3.2**, Vitest **5.0.3**, Playwright **1.58.2**/Chromium, Wrangler **4.148.0**, Sandbox SDK **1.0.0**, jose **6.1.3**.
- Docker is unavailable. Actual Cloudflare deployment configuration, account authentication, human Access identity, an approved application origin and a finite spending approval are absent. No deployed workflow or real provider call was performed.

Implementation identities normalize line endings and cover application, package, fixture, test, script, CI and build-configuration files. Documentation-only edits do not change that identity; source archive manifests additionally cover packaged documentation/notices. Identity matching is not independent attestation.

## Current checks

`npm run verify:local` passed all **seven checks**, from 07:47:23 to 07:50:16 UTC on 2026-10-07.

| Check | Observed result | Boundary |
| --- | --- | --- |
| Local doctor | Pass | Node, Git and local prerequisites; explicitly reports missing cloud prerequisites |
| TypeScript | Pass | Local API, UI, domain, coordinator, scripts and tests |
| Unit/integration regressions | **84 passed**, 7 files, **94.87 seconds** | Real local Git plus explicitly scripted-provider and policy/storage-double tests |
| Production build | Pass | Approximately **89.99 kB gzipped JS**, **16.17 kB gzipped CSS**, plus two self-hosted font files |
| Browser regressions | **4 passed**, **51.7 seconds** | Both project workflows; keyboard/focus/responsive checks; tested-view axe scans |
| Worker-only bundle | Pass | Generated bindings, cloud TypeScript and Wrangler dry-run; containers omitted only in a temporary check configuration |
| Dependency audit | **0 known vulnerabilities** | npm registry advisory snapshot; not a security audit |
| Full local recording | **361.16 seconds**, 20 scenes, no browser errors | Actual deterministic Git workflows; captioned, no audio; UI actions are automated |
| Standalone replay | Both projects pass; **0 external requests**, no browser errors | Correct retained receipts and mutation refusal; playback does not execute the workflow again |
| Draft source packaging | Pass; **129 source files** plus package status and source manifest | Local ZIP only; no upload, release tag, licensing approval or submission |
| Fresh archive installation | `npm ci`, build and **84 tests** pass | Fresh directory and dependencies on this same machine; not an independent installation |
| Real container build/execution | **Blocked / exit 1** | Docker engine unavailable; a Worker dry-run is not a substitute |
| Cloud preflight | **Blocked / exit 1** | Docker, deployment configuration, origin, approval, Wrangler identity and Access identity missing |

The browser suite exercises the RelayBoard Mesh → conflict → fixture resolution → exact review → publication → receipt loop and RouteKit's explicit replacement-file loop. It also checks independent retained project histories, keyboard entry, focus restoration, 320 px project-navigation layout and 390×844 navigation/read-only behavior. Axe reports no violations in the scanned views, not every possible state or a screen-reader audit.

## Retained local artifacts

Generated artifacts and logs are in ignored **`release/`**, separate from committed source. They are not automatically available to somebody who clones or extracts the source. Reproduce them using the README before relying on their ledger entries.

- `release/local-verification.json`, `release/logs/`: exact commands, exit results, durations and implementation hashes.
- `release/demo-local.webm`, `release/demo-recording.json`: measured video duration, SHA-256, twenty scene timings and explicit evidence limitations.
- `release/replay/`, `release/replay-check.json`: both pinned snapshots/files, built assets and a dependency-free loopback replay server.
- `release/mesh-weave-comparison.png`, `release/routekit-reviewed.png`: actual full-page UI captures, inspected locally. Sampled frames from the recorded video were also inspected; this is not an independent media review.
- `release/changemesh-draft-source.zip`, `release/package-manifest.json`: LF-normalized source, file hashes, notices and run instructions. PRDs, credentials, operator settings, runtime data and dependencies are excluded. Companion video/screenshots remain separate files.
- `release/clean-install.json`, `release/logs/clean-install.txt`: the tested archive's SHA-256, install/build/test results and same-machine limitation.
- `release/container-check.json`, `release/cloud-preflight.json`: **failed/blocked** prerequisite reports, not deployment evidence.

Archive hashes must match the clean-install report; a newly packaged archive is not automatically the previously tested archive. Reports, recording and archive manifest must match the current implementation digest. The source remains a **draft not approved for public distribution**.

## Expanded regression coverage

- **Profiles and scope:** RelayBoard and RouteKit use the same lifecycle; immutable retained profile choices; task-specific edit/candidate scope; UTF-8 file limits; numeric/nested JSON observations; an eight-task custom profile with eight independent Git attempts and ten observations. Limits of 128 tasks, 16 concurrent attempts and 32 selected candidates are bounds, not measured throughput promises.
- **Explicit resolution:** actual conflict files only; full replacement files; actor/digest provenance; fresh integration validation; original candidates and conflicting trials retained; separate approval/publication; forward-only revert and prior receipts retained.
- **Persistence:** independent local project roots and serialized/idempotent creation; atomic chunked cloud-state storage tested with doubles; Unicode, digest corruption, rollback, migration, shrinking state and oversized-state refusal. No deployed Durable Object durability is inferred.
- **Authority and review:** contract/context digests; dependencies and supersession; lease/generation/deadline fencing; cancel/checkpoint/replacement; callback replay; exact review tuple; tampered evidence; expected-head refusal; publication reservation and local lost-response reconciliation.
- **Cloud/operator policy:** Access signatures/audience/expiry and D1 role decisions; scoped capabilities; exact Git smart-HTTP grants; credential-bearing redirects denied; origin/namespace validation; configured-secret redaction; finite spending-approval validation. These are local policy tests, not a deployed security review.
- **Orchestration:** scripted-provider overlapping attempts, usage accounting, invalid-response precharges and scoped signal tools. Pending/failed/scripted requests do not count as successful real-provider HTTP overlap. HTTP overlap is not GPU telemetry; signal retrieval is not proof of agreement or beneficial code adaptation.
- **Mesh:** scoped advisory discussion; claimed criterion coverage distinguished from check verdicts; pinned alternative weaves; stale-input refusal; retained raw/resolved trials; ability to review an older trial; restart persistence.

## Historical measurements

The earlier P0/Mesh artifacts under `docs/evidence/` are retained **historical** evidence. Their 61-test/two-browser-test counts and earlier screenshots are not the current suite or current-source recording.

The earlier [`benchmark.deterministic.json`](evidence/benchmark.deterministic.json) contains five sequential and five three-attempt local fixture trials. Its medians were 4,191 ms and 3,544 ms, respectively. It has **not been refreshed for this implementation**. It used real local Git, no model calls, fixture resolution and automated approval; human review time is `null`. Do not present those timings as a current performance measurement, a live-agent speedup or a production latency guarantee.

## Still required

Build, execute and inspect the real image; provision/deploy actual cloud resources; exercise authenticated Artifacts expected-head and controlled post-push response-loss behavior; separately test process-death/cold-start recovery; perform deployed Access/D1, role, egress and isolation checks; demonstrate three real overlapping candidate-producing attempts, meaningful coordination and checkpoint handoff; collect five paired live benchmarks including failures and actual costs; obtain an independent installation and owner eligibility/rights/license decisions; tag, publish reviewed source/video, verify anonymous access and submit manually.

The anonymous GitHub repository API check on 2026-10-07 returned HTTP **404** (`Not Found`); public source accessibility is not established. The CI workflow has not been observed running remotely. Base/shim registry digests are pinned, but no built or deployed image has been verified. No cloud resources, paid inference, public upload, release tag or competition submission were initiated.

See [release gates](release-gates.md), [limitations](limitations.md), [cloud setup](cloud.md) and [entry draft](competition-entry.md).
