# Application and attempt protocol

Application routes use `/api/v1`. Local and cloud modes support named projects selected from reviewed profiles. Cloud adds Access/D1 authorization, provisioning, aliases and scoped callbacks. The profile catalog is compiled source, not an arbitrary template-upload API.

## Operator routes

- `GET /health`: configuration and optional source/instance identity, not inference evidence.
- `GET /projects`: accessible projects and reviewed template choices.
- `POST /projects`: `{ "projectId": "routes-review", "template": "routekit" }`, plus `Idempotency-Key`. Local creation respects read-only mode. Cloud creation requires an enabled, pre-seeded owner membership for that exact ID.
- `GET /projects/:projectId`: current snapshot and exact review digests.
- `GET /projects/:projectId/events?after=N`: at most 100 sequenced events; resnapshot after gaps.
- `GET /projects/:projectId/files?path=...&oid=...`: profile-allowlisted source at the requested current canonical identity. A stale identity is rejected.
- `GET /projects/:projectId/export`: run manifest.
- `POST /projects/:projectId/commands`: `{ "command": "...", "input": {}, "expectedVersion": 1 }` and a unique `Idempotency-Key`.

Cloud provisioning is synchronous; generated identities make retries target the same logical project. It cannot switch a retained profile. A failed provisioning operation never returns a ready snapshot. Cloud REST aliases use the same commands and versions; aliases not containing a project ID require `?project=<id>` (default `relayboard`).

Commands include `contract.save`, `contract.supersede`, `task.create`, `task.dependencies`, `task.retry`, `run.start`, `attempt.cancel`, `integration.build`, `integration.revert`, `review.decide`, `integration.publish`, `publication.reconcile`, `policy.save`, `project.cleanup`, `coordination.post`, `weave.create` and `weave.rehearse`.

- `integration.build`: `{ candidateIds, resolve?: boolean, resolutions?: Record<path, completeFile> }`. Fixture resolution and explicit replacement files are mutually exclusive. Replacements must address observed conflicts inside accepted scope. Their actor and file digest are retained.
- `weave.create`: `{ name, candidateIds, resolution: "none" | "profile-fixture" }`. The earlier `csv-fixture` value remains a compatibility alias. Recipes pin exact inputs; rehearsals never publish.
- `coordination.post`: `{ path, kind, message, replyTo? }`. Notes are advisory, not contract amendments.
- `verification.arm`: `{ integrationId }`, owner-only, disabled unless deployment verification is explicitly enabled. It arms one controlled post-push lost-response fault; no local fixture run counts as remote recovery evidence.

A repeated key and normalized payload returns the original logical result. Payload reuse fails. Fresh stale versions fail. Revoking a specific immutable attempt ID is the sole optimistic-version exception: unrelated worker progress cannot block `attempt.cancel`; the attempt must still be running. Review/publication keep their exact-version and tuple checks.

No user command accepts a shell, Git command, arbitrary model endpoint or repository URL. Profile/task scope is checked both for model edits and observed candidate changes.

## Cloud attempt callbacks

An authorized builder requests `POST /attempts/:id/capability?project=<id>` with `{}`. The ten-minute callback token is not a Git/platform/provider credential. It binds workspace, project, attempt, generation and operations. Do not log it.

Use `Authorization: Bearer <capability>`, JSON and a unique key:

- `POST /attempts/:id/heartbeat?project=<id>`: `{}`. Reusing a key does not renew the lease again.
- `POST /attempts/:id/checkpoints?project=<id>`: `{ "currentOid": "...", "actions": [], "unresolved": [], "nextActions": [] }`.
- `POST /attempts/:id/candidates?project=<id>`: `{ "headOid": "...", "baseOid": "...", "contextDigest": "..." }`.

The coordinator verifies authority, context, ancestry and observed paths. Submitted verdicts, declared path lists, publication requests and extra fields are rejected. Checkpoint claims never replace integration evidence. A generic external-agent SDK is not supplied.

## Bounded model tools and request evidence

`list_files`, `read_file`, `edit_file`, `check`, `checkpoint`, `finish`, `signal`, `read_signals`.

The pinned context includes the profile ID and readable files. Edits require current-file digest, task scope and contract scope. `check` must name the pinned profile. Expected observations are withheld from execution. `finish` requires an observed passing protected check; the integration still gets a separate combined validation.

Coordination tools return scoped untrusted reference data. A reply can refer to a retrieved signal ID but cannot authorize a new tool, path, budget or contract. Retrieval is recorded, not treated as agreement.

`providerCalls` retain request ID, attempt, provider, model, start/end, outcome and observed token usage. Pending or failed records never count as successful inference. No private chain-of-thought is requested or stored. Invalid/lost responses retain precharged envelopes; `estimatedRequests > 0` explicitly marks uncertainty.

## Replay and internal operations

`GET /demo?project=<id>` and `/demo/files?project=<id>&path=...&oid=...` serve read-only data. Cloud replay must be deliberately uploaded, is rate-limited, and uses chunked storage independent of authoritative project state. Its source is pinned to the same exported canonical OID.

`POST /api/internal/publish-demo` and `/api/internal/artifacts-smoke` require a separate operator bearer token and appropriate Access policy. Smoke operations also require a UUID `sessionId`; cleanup cannot target another session's disposable repositories. Agents never receive this authority.

Representative errors: `STALE_VERSION`, `LEASE_EXPIRED`, `IDEMPOTENCY_CONFLICT`, `SCOPE_VIOLATION`, `CONTRACT_INCOMPATIBILITY`, `EVIDENCE_INCOMPLETE`, `APPROVAL_REQUIRED`, `CANDIDATE_STALE`, `PUBLICATION_PENDING`, `PROFILE_MISMATCH`, `BUDGET_EXCEEDED`, `EXECUTION_DISABLED`. Reconcile uncertain external effects instead of assuming failure means nothing happened.
