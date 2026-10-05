# Verification report — P0 implementation work

P0 baseline recorded **2026-10-04**, Mesh room regression checks updated **2026-10-05**. These are local measurements and compile checks, not deployed-cloud or real-model results. The original PRDs remain unchanged.

## Environment

Windows; Node **24.21.0**; npm **11.21.0**; Git **2.46.2.windows.1**. Vite **8.3.2**, Vitest **5.0.3**, Playwright **1.58.2**/Chromium, Wrangler **4.147.0**, Sandbox SDK **1.0.0**, jose **6.1.3**.

Docker is unavailable. Cloudflare account/API credentials, OpenAI credentials and the optional demo upload secret are unconfigured. No account resources, paid inference, source publication or competition submission were initiated.

## Final checks

| Check | Observed result | Boundary |
| --- | --- | --- |
| `npm run typecheck` | Pass | Local API, UI, domain, coordinator, scripts and tests |
| `npm test` | **61 passed**, 5 files, 47.05 seconds | Real local Git plus scripted-provider/policy simulations |
| `npm run build` | Pass | Approximately 88 KB gzipped JS and 16 KB gzipped CSS |
| `npm run test:e2e` | **2 passed**, 19.9 seconds | Complete Mesh-to-publication browser workflow; five-view axe scan |
| Axe checks | **No violations in the tested views** | Mesh, Work, Review summary, History, Settings; not every modal or a screen-reader audit |
| Mobile browser flow | Pass | Navigation/read-only behavior and overflow checks at 390×844 |
| `npm run cloud:bundle` | Pass | Generated types, cloud TypeScript, Worker-only Wrangler dry-run |
| `npm run cloud:check` | **Blocked / exit 1** | Actual deployment configuration requires Docker, including in dry-run mode |
| `npm audit --registry=https://registry.npmjs.org` | **0 known vulnerabilities** | Installed dependency advisory snapshot, not a security audit |
| `npm run doctor` | Local prerequisites pass | Reports Docker and remote credentials unavailable |
| `npm run release:check` | **8 open gates**, expected nonzero exit | Evidence bookkeeping only |
| Local app health | HTTP success at ports 5173 and 4310 | Deterministic mode; original three tasks remain queued, zero attempts |

`cloud:bundle` deliberately removes the container declaration from a temporary check-only configuration and always uses `--dry-run`. It does not build an image or verify its startup, networking, storage, credentials, or isolation. The real `cloud:check` was attempted separately and reported that Docker could not be launched.

## Added regression coverage

- Access signature/audience/expiry checks, explicit membership roles and cross-workspace rejection.
- Scoped callback JWTs; forbidden operations, generation mismatch, expiry, absolute runtime deadline, canceled callbacks and callback idempotency.
- Exact Git smart-HTTP grants; rejection of other repositories, write endpoints under read grants, redirects/query alterations, localhost and metadata targets.
- Known secret/sentinel redaction and provider-error body withholding.
- Live-loop refusal of non-isolated runtimes, stale digest/path edit rejection and unknown shell-tool rejection.
- **Three overlapping scripted test-provider attempts** with usage accounting and multi-commit integration. This is orchestration coverage, **not real inference** and not a Cloudflare isolation test.
- Conservative precharges retained for invalid provider responses, instead of silently refunding potentially billed work.
- Dependency edits/cycle rejection and sequential capacity-aware queue draining.
- Explicit contract supersession preserving original contexts and invalidating approval paths.
- Forward-only revert of the whole current integration, with fresh validation/approval and retained prior receipts.
- Independent oracle rejection of candidate-authored `passed` flags; controlled process/import/constructor probes fail validation.

Existing tests continue to cover real Git conflicts, original candidate retention, combined CSV behavior, no approval bypass, stale expected-head rejection, tampered/substituted evidence, lost-response reconciliation, local HTTP authorization and read-only enforcement, checkpoint replacement, and the complete browser workflow.

## Mesh room regression coverage — 2026-10-05

- Existing projects migrate additively with empty message/recipe ledgers.
- Shared surfaces distinguish declared scope from observed candidate overlap; criterion selection is explicitly claimed coverage, not a check verdict.
- Advisory messages enforce scope, generation, lease, context, parent, role and capacity checks; canceled-peer signals are excluded from new retrieval.
- A scripted test provider exercises `read_signals` and `signal`, receiving reference data without acquiring publication or contract authority. This is not real inference.
- Real-Git raw and fixture-resolved recipes preserve separate outcomes and original fragments, bind recipe provenance into approval, retain idempotent trial references, and do not move main during rehearsal.
- Stale heads/policies/candidates, duplicate task fragments and active execution prevent invalid rehearsal. Recipes and messages survive controller restart.
- Browser coverage saves both alternatives, opens an older conflicting trial rather than the newest successful one, then reviews/approves/publishes the exact resolved trial.
- The new stream styles are namespaced, preventing an `empty-state` component collision; small-text contrast and heading order were corrected. Desktop and 390×844 mobile screenshots were inspected. The page has no document-level horizontal overflow; the stream canvas scrolls independently on narrow screens.
- Unrelated state progress no longer blocks cancellation of a specific immutable attempt ID. Approval/publication retain their optimistic version checks.

Retained local output: [unit tests](evidence/mesh-tests.txt), [browser tests](evidence/mesh-browser.txt), [Worker-only bundle](evidence/mesh-worker-bundle.txt), and [the comparison screenshot](evidence/mesh-weave-comparison.png). The browser scan also covers the populated Mesh room before publication, with both alternatives visible.

See [the feature guide](mesh-room.md). Worker-only bundling and cloud typechecking passed again. No container, account resource, real provider, remote failure scenario or remote CI run was exercised by this follow-up.

## Deterministic benchmark — prior P0 baseline

Command: `npm run benchmark -- --samples 5`. Raw report: [`evidence/benchmark.deterministic.json`](evidence/benchmark.deterministic.json).

Five fresh sequential trials and five fresh three-attempt trials used real local Git, no artificial worker delays, zero model calls, zero cloud operations, explicit fixture resolution, automated approval and a receipt.

| Local fixture mode | Median total to receipt | Sample p95 |
| --- | ---: | ---: |
| Concurrency 1 | 4,191 ms | 4,248 ms |
| Concurrency 3 | 3,544 ms | 3,597 ms |

These are small-sample Windows fixture measurements, **not a live-agent speedup claim**. Human review duration is explicitly `null`; there was no human reviewer in the benchmark automation. The report records first-candidate timing, lease overlap, resolution count, zero provider tokens, receipt IDs and profile digests. A small-sample p95 is not a production latency guarantee.

## Still required

Build and scan/pin the real image; provision and deploy actual cloud resources; exercise remote Artifacts expected-head/recovery semantics; verify Access/D1 and sandbox egress/isolation against a deployed adversarial fixture; perform three real concurrent model attempts and five paired live benchmark trials; independently install on a clean machine; review eligibility, ownership and licensing; tag/record/publish only with authorization; complete human submission.

The proposed CI workflow has not been run remotely. Tests repeatedly create fresh local directories, but that is not an independent fresh-machine trial. See [release gates](release-gates.md), [limitations](limitations.md) and [cloud setup](cloud.md).
