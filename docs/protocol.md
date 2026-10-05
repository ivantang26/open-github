# Application and attempt protocol

All application routes use `/api/v1`. Local mode supports the RelayBoard command/snapshot API. Cloud mode additionally implements provisioning, hosted authorization, REST aliases and scoped attempt callbacks. Only the fixed `relayboard` project and supplied template are supported.

## Operator routes

- `GET /health`: execution configuration, not proof of a successful model call.
- `GET /projects/relayboard`: current snapshot and exact review digests.
- `GET /projects/relayboard/events?after=N`: at most 100 sequenced events plus latest sequence; resnapshot after gaps.
- `GET /projects/relayboard/files?path=...&oid=...`: allowlisted source at the requested current canonical identity; stale identity is rejected.
- `GET /projects/relayboard/export`: run manifest.
- `POST /projects/relayboard/commands`: `{ "command": "...", "input": {}, "expectedVersion": 1 }` plus `Idempotency-Key`.
- Cloud `POST /projects`: `{ "template": "relayboard" }`, owner and idempotency key required. Generated resource names make provisioning retries target the same logical project. Provisioning is currently synchronous; failures never return a ready snapshot.
- Cloud REST aliases: `POST /projects/relayboard/contracts`, `/contracts/contract_relayboard/tasks`, `/projects/relayboard/runs`, `/reviews/:integrationId/decisions`, `/integrations/:integrationId/publish`. Aliases accept `{ "input": {}, "expectedVersion": N }` and use the same coordinator commands.

Mesh commands: `coordination.post` with `{ path, kind, message, replyTo? }`, `weave.create` with `{ name, candidateIds, resolution }`, and `weave.rehearse` with `{ weaveId }`. Recipes pin exact inputs and rehearsals never publish. See [mesh-room.md](mesh-room.md).

Commands: `contract.save`, `contract.supersede`, `task.create`, `task.dependencies`, `task.retry`, `run.start`, `attempt.cancel`, `integration.build`, `integration.revert`, `review.decide`, `integration.publish`, `publication.reconcile`, `policy.save`, `project.cleanup`.

A repeated key and normalized payload returns the original logical result. Revoking an immutable attempt ID is the sole optimistic-version exception: unrelated concurrent progress cannot block `attempt.cancel`. The attempt must still be running; this does not weaken review or publication version checks. Payload reuse fails. Fresh commands with stale project versions fail. Policy/base changes invalidate preflight; approvals bind the exact tuple and cannot float to another head. No user command accepts an arbitrary shell, Git command, model endpoint, or repository URL.

## Cloud attempt callbacks

An authorized builder obtains `POST /attempts/:id/capability` with `{}`. The response contains a ten-minute callback token, **not** a Git/platform/provider credential. Do not log it. It is tied to workspace, project, attempt, generation and operation set.

Use `Authorization: Bearer <capability>`, JSON and a unique `Idempotency-Key`:

- `POST /attempts/:id/heartbeat`: `{}`. Reuse a key only when retrying the same heartbeat; it does not renew a lease again.
- `POST /attempts/:id/checkpoints`: `{ "currentOid": "...", "actions": [], "unresolved": [], "nextActions": [] }`.
- `POST /attempts/:id/candidates`: `{ "headOid": "...", "baseOid": "...", "contextDigest": "..." }`.

The coordinator validates current authority, existence/ancestry, context identity and observed paths. Submitted test verdicts, declared path lists, publication requests and extra fields are rejected. Checkpoint claims never replace fresh integration evidence. Current built-in workers use equivalent internal lease-checked transitions; a generic external-agent SDK is not provided.

## Bounded model tools

`list_files`, `read_file`, `edit_file`, `check`, `checkpoint`, `finish`, `signal`, `read_signals`. Rendezvous signals are scoped, lease-checked advisory reference data. They cannot authorize edits, permissions, validation or publication. Retrieval is paged and recorded, not an agreement acknowledgment. Edits require the digest of the last read and approved scope. A model cannot select a validator executable or command, install packages, access arbitrary network locations, or approve its output. `finish` requires an observed successful check; integration still runs a separate combined validation.

Unknown/invalid/lost responses consume a conservative precharged envelope. Valid responses settle to observed usage. `estimatedRequests > 0` means reported token totals include uncertainty, not measured provider billing.

## Replay

Local `GET /demo` is a public read-only fixture snapshot. Cloud `/demo` and `/demo/files` serve an explicitly published recorded replay, rate-limited separately from execution. Anonymous users cannot provision or mutate cloud projects. Internal smoke/upload routes use a separate operator secret and must never be exposed to agents.

Representative errors: `STALE_VERSION`, `LEASE_EXPIRED`, `IDEMPOTENCY_CONFLICT`, `SCOPE_VIOLATION`, `CONTRACT_INCOMPATIBILITY`, `EVIDENCE_INCOMPLETE`, `APPROVAL_REQUIRED`, `CANDIDATE_STALE`, `PUBLICATION_PENDING`, `PROFILE_MISMATCH`, `BUDGET_EXCEEDED`, `EXECUTION_DISABLED`. Network/cloud failures must be reconciled against retained authority rather than interpreted as proof that no side effect occurred.
