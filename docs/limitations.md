# Current limitations and open P0 gates

The local implementation and cloud execution code are substantially built. **Competition P0 is not certified complete.** Read [verification](verification.md) for measured results and [release gates](release-gates.md) for what remains.

## Implemented and exercised locally

- Real Git contract → attempts → conflict → resolved integration → protected evidence → exact approval → publication → receipt.
- Mesh room with scoped advisory rendezvous threads and pinned alternative weave recipes. Rehearsal uses real Git and retains each outcome; the graph does not claim to eliminate conflicts.
- Immutable contexts, retained checkpoints, interruption/replacement, explicit supersession, dependency editing/cycle rejection, confirmed-queue draining and bounded concurrency.
- Whole-attempt tree-delta integration, deterministic resolution records, stale/evidence guards and forward-only reviewed reverts of the current receipt.
- Access/capability/role/egress policy unit tests, scripted-provider orchestration, conservative token accounting, controlled validation-tampering probes and browser regression tests.

A scripted provider is a **test double**, not evidence of real model intelligence or inference concurrency. Local clones and VM instrumentation are **not an OS sandbox**.

## Implemented cloud path — unverified remotely

Authoritative Durable Object coordinator, Artifacts-backed forks, container execution, scoped egress mediation, OpenAI JSON adapter, external callbacks, Access + D1 membership, R2 evidence, separate publisher, alarms and cleanup. Worker types/bundling can be checked without an account. Container build requires Docker; actual execution requires account entitlements, configured bindings, credentials and approved spending.

No Docker build, cloud deployment, remote Git CAS/recovery run, live model call, remote role/egress/security test, or independent audit has occurred. Do not use private source before those gates pass.

## Deliberate and remaining boundaries

1. One controlled RelayBoard project per configured workspace. No arbitrary imports or package installation. Import was optional in the PRD; this implementation rejects it rather than executing unknown projects.
2. Three task kinds and a fixed acceptance profile. Live agents can edit within those tasks, but new prose does not automatically create executable criteria. Pure TypeScript exports only; imports and general build systems are unsupported.
3. Local rendezvous messages are scripted broadcasts; fixture patches do not adapt to discussion. Live signal tools have scripted-provider coverage, not real-model cooperation evidence. Recipes are limited to twenty per workspace and five rehearsals each; rehearsal waits for active attempts to finish.
4. The resolver is an explicitly selected **versioned deterministic fixture**, not a general live resolution agent. Mixed contract revisions require owner action, not an invented compromise. Reapplying integrated changes may be rejected.
5. Cloud provisioning/build/revert operations are synchronous, not fully featured background-job UIs. Integration construction waits for active attempts to end. Validation is serialized separately. These choices limit throughput and need remote latency testing.
6. Expired running cloud work is fenced and replaced explicitly, not blindly replayed. Failure classification, abandoned-resource handling and provisioning recovery still require remote fault-injection testing.
7. Cleanup preserves all referenced provenance indefinitely. There is no automatic retention/garbage-collection policy or production storage/cost planner.
8. Revert only supports the currently published receipt and the controlled fixture tree. It cannot reverse external side effects, migrations, or later independent changes.
9. Secret redaction covers configured values and known patterns, not every possible secret. Public exports/replays require manual review. Private repositories remain unsupported.
10. Token accounting is conservative on failed/unknown responses. It is not a currency meter, provider invoice reconciliation or proof that a third-party provider honors a requested limit. Cloud resource charges require operator monitoring.
11. Validation proves the selected bounded observations, not universal semantic correctness or absence of malicious behavior. A digest-pinned image must be observed remotely. Node/VM/container dependency security needs independent review.
12. Local file persistence is single-process rename-based storage, not power-loss-safe distributed persistence. Cloud durability uses a separate Durable Object backend; equivalence across real failure boundaries is not yet proven.
13. Five local sequential/parallel fixture trials are not the required live benchmark. Human review timing, live costs, five real paired trials, independent fresh-machine installation, demo recording, eligibility, rights, licensing approval and submission remain open.

Use `npm run release:check` to inspect the evidence ledger. It intentionally exits nonzero while release gates are open.
