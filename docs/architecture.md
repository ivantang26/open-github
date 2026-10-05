# Architecture

## Shared coordination model

The React application uses versioned commands. `MeshService` serializes state transitions and binds tasks to immutable contract/task/base/policy/checkpoint bundles. It reserves leases, generations, token envelopes and an outbox before starting work. Only an accepted, integrated dependency satisfies a successor.

`RepositoryRuntime` and `StatePersistence` separate execution from authority:

- **Local:** `LocalRuntime` wraps real Git clones and a file-backed coordinator. It accepts only checked-in deterministic fixture patches. It is not an OS sandbox.
- **Cloud, implemented but not remotely verified:** `ProjectCoordinator` stores authority in Durable Object storage. Alarms drain persisted dispatch and fence expired generations. `CloudRuntime` owns Artifacts repositories, Git grants, execution sandboxes and R2 evidence. D1 stores explicit membership; Access JWT verification authenticates callers.

Only RelayBoard is supported: one controlled project per configured workspace. Arbitrary imports and package installation are not exposed.

## Cloud trust boundaries

```text
Browser → Worker: Access signature/issuer/audience/expiry + D1 role
              → ProjectCoordinator: leases, budget, outbox, review, publication
                  ├─ OpenAI HTTPS adapter (provider secret remains in Worker)
                  ├─ attempt container + independent Artifacts fork
                  ├─ trusted integration-builder container
                  ├─ separate validation container → observation output → Worker oracle
                  ├─ trusted publisher container → guarded canonical Git push
                  └─ R2 evidence / receipts in Durable Object storage
```

Containers use denied internet access. `GitEgress` intercepts only an exact Artifacts smart-HTTP destination, checks a short-lived coordinator grant and current attempt/publication authority, injects a narrowly scoped repository token, refuses redirects, and revokes the token. Model tools cannot request a shell, arbitrary network, secrets, policy changes, or publication. A builder never executes candidate code; a publisher has a different sandbox identity.

The live loop exposes list/read/optimistic-edit/check/checkpoint/finish plus bounded rendezvous post/retrieval. Peer and human notes are untrusted reference data tied to path, base and contract, and excluded from new delivery when the producing peer loses authority. It caps turns, input context, output, wall time and tokens. A worst-case request charge is persisted before each provider call; successful structured responses settle to observed usage. Unknown/invalid/lost responses keep a conservative charge. This is a token ceiling, not a verified currency estimate.

Every meaningful edit is committed and retained. Integration applies the **entire base-to-head tree delta**, not just the last checkpoint commit. The fixed CSV resolver has an explicit resolution record and is labeled deterministic even when its inputs came from live agents.

## Mesh room

The default UI projects the contract, task streams and shared surfaces. Declared intersections are not presented as actual conflicts. `signals` form an append-only advisory thread ledger with retrieval receipts; fixed workers emit labeled scripted plans, while the live runner can consult the bounded feed.

`weaves` retain exact ordered candidates, heads, base, contract/policy/profile and an explicit resolver choice. Rehearsal delegates to the existing integration builder, retains each trial independently and never writes main. Review binds both the integration evidence and the weave recipe identity. Changing input authority invalidates a recipe rather than quietly rebasing it. Existing data migrates additively with empty ledgers. See [mesh-room.md](mesh-room.md).

## Validation

Validation clones an exact retained commit into a separate container, revokes its Git grant before execution, makes its workspace read-only, and uses an unprivileged process with Node permissions. A VM realm limits candidate access to instrumentation, but the VM is **not** the security boundary. The cloud container is the intended boundary and remains unverified remotely.

Only pure TypeScript exports from the supplied fixture are supported; imports are rejected. The Worker keeps expected outputs and verdict logic outside the candidate process. Execution returns bounded values, never authoritative `passed` flags. Inputs include per-run nonces. The protected profile binds the harness, oracle cases and dependency policy. Cloud evidence requires an observed digest-pinned image and retained R2 payload; the dependency-free fixture explicitly has no package lockfile.

Validation has a separate serialized queue. Integration building currently requires active attempts to finish or be interrupted, avoiding a long synchronous build holding the command queue while heartbeats need it. This is a deliberate throughput limitation, not a distributed-job scalability claim.

## Durability and recovery

Publication persists an operation before the Git update. Approval binds exact code, expected old head, candidates, contract/policy revisions, evidence, revert metadata and resolution provenance. The publisher checks ancestry and uses an explicit expected-value `--force-with-lease` only for `refs/heads/main`. A remote endpoint test is still mandatory before release.

Reconciliation recognizes the intended new head, retries at the expected old head at most once per invocation, or stops on an unrelated head. Unknown outcomes retain the operation. A revert is a new reviewed commit, not deletion or reset; the supported revert requires the selected receipt to be current main.

Local restart fences active attempts. Cloud restart keeps unexpired authority until its deadline but does not blindly replay an already-running expensive request. Failed/expired attempts require explicit replacement. Referenced forks and evidence remain available; cleanup stops idle execution and removes unreferenced repositories only.

## Public demonstration

`DemoStore` is **separate** from `ProjectCoordinator`. It serves deliberately uploaded, rate-limited, read-only recorded snapshots and pinned source. It does not execute tasks. A replay is never evidence that the current deployment ran a model or a sandbox.
