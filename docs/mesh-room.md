# The Mesh room

**Branches are storage. Intent is the interface.**

A conventional workflow asks each agent to own a branch, then asks a human to reconcile the branches. The Mesh room makes three different things first-class: the shared intention, the conversation where work intersects, and the combinations worth testing.

Git remains the portable substrate. There is no new proprietary version-control format and no claim that a diagram eliminates semantic conflicts.

## 1. Agent streams, not a race to main

Open `/` or `/#mesh`. The shared contract fans out into the actual task streams. Each stream shows its current attempt, pinned code reference, candidate status and execution mode. Inspecting a stream opens the existing context/checkpoint drawer; interrupting it targets that immutable attempt ID, not whichever agent next occupies its task slot.

The lines show relationships and selection, not invented processing activity. A running stream reflects coordinator state. A planned shared path is explicitly different from an observed candidate overlap, and neither alone proves a merge conflict.

The existing Work board remains available for creating tasks and editing dependencies.

## 2. Rendezvous, not file locks

Each declared file surface has a coordination thread. People can post an intent, question or observation. Live-adapter workers have two additional bounded tools:

```json
{"tool":"read_signals","after":0}
{"tool":"signal","path":"src/export.ts","kind":"question","message":"Are header labels outside the raw-cell escaping function?"}
```

The shared schema rejects extra authority fields. An agent can post only on its pinned task paths while its current lease/generation remains valid. Retrieval is limited to six messages at a time from the same path, contract revision and base commit. Signals from canceled, expired, failed or superseded peers are excluded from new retrieval. Original messages and retrieval references remain in history.

Replies must identify a real parent on the same surface/base/revision. Identical messages are deduplicated. The prototype caps each attempt at twelve signals and each project at two hundred.

**A note is not a contract amendment.** Human notes and peer claims are untrusted reference material, never executable instructions, scope grants, approval, or protected evidence. Retrieved does not mean understood, agreed with, or implemented. A changed requirement still needs an explicit contract revision.

In local mode, fixed workers broadcast labeled, scripted plans. They do **not** reinterpret their patches in response to the conversation. Live tool wiring is covered by a scripted-provider test; real-model coordination has not been exercised.

## 3. Weaves, not disposable branch juggling

A weave is a saved recipe for a possible combined change:

- Ordered immutable candidate IDs and exact source heads.
- Expected canonical head and pinned contract/policy/profile.
- Explicit choice of no repair or the selected profile's known fixture resolver.
- A recipe digest, creator and retained trial references.

Select admitted fragments in the graph, name the combination, then **Save weave**. This stores metadata only. **Rehearse** creates a separate real Git integration trial through the existing trusted builder. It can produce a textual conflict, failed evidence, or a reviewable exact commit. It cannot approve or publish.

Try these two recipes using the same three fixture fragments:

1. **Original fragments**, without repair: the two CSV patches really conflict.
2. **Both intentions preserved**, with the explicitly selected fixture resolver: a new trial preserves escaping and optional headers and runs the combined protected checks.

[The historical local comparison screenshot](evidence/mesh-weave-comparison.png) records the earlier browser test before approval, not real-model or cloud execution. The current-source capture is generated at `release/mesh-weave-comparison.png`; see [current verification](verification.md) for the recording and source identity.

Both futures remain visible. The original fragments and canonical main stay unchanged by rehearsal. Select **Review trial** to open that exact trial—even an older failing one—not whichever trial was created last. Approval and publication remain separate actions in Review, with weave identity bound into the review tuple.

The coverage list says which criteria the selected candidates **claim**; a partial selection is not presented as the complete contract, and check results remain separate. A changed head, policy, validation profile, superseded candidate, or already integrated candidate prevents reusing a stale recipe for execution. Save a new recipe rather than quietly moving its inputs.

The prototype retains twenty recipes per project and permits five rehearsals per recipe. Repeated commands with the same idempotency key return the original result. Building currently waits for active attempts to finish or be interrupted, as with the existing integration builder; rehearsal is not background speculative execution during active coding.

## Commands and code

All human actions use the existing authenticated, optimistic-versioned command endpoint:

- `coordination.post`: `{ path, kind, message, replyTo? }`
- `weave.create`: `{ name, candidateIds, resolution: "none" | "profile-fixture" }`
- `weave.rehearse`: `{ weaveId }`

RelayBoard and RouteKit use this same room; named projects retain separate recipes and threads. Selections are bounded to 32 candidates. The earlier `csv-fixture` value remains a compatibility alias. Explicit non-fixture conflict replacements are supplied from Review, not silently inserted into a weave recipe. See [profiles](project-profiles.md).

Owners and builders can create/rehearse recipes. Reviewers can discuss and review but cannot allocate rehearsal execution. Viewers and public replay visitors cannot mutate anything.

- `apps/web/src/Mesh.tsx`, `mesh.css`: graph, rendezvous, composition and comparison UI.
- `packages/domain/collaboration.ts`: browser-safe projections; declared versus observed intersections and claimed criterion coverage.
- `packages/domain/collaboration-schemas.ts`: strict message/recipe schemas.
- `packages/coordinator/service.ts`: persistence, lease checks, thread delivery, recipe creation and rehearsal.
- `packages/runner/live.ts`: advisory tool mediation.
- `tests/collaboration.test.ts`: real-Git alternatives, persistence, fencing, scope, deduplication, paging and scripted tool delivery.
- `tests/e2e/workflow.spec.ts`: the complete human path, exact older-trial selection, publication of a weave trial, mobile/read-only behavior and accessibility checks.

The new ledgers are additive: older project data loads with empty `signals` and `weaves`. They are included in snapshots/exports and deliberate recorded replay uploads. Review public exports for sensitive information. Cloud/live release gates from the main documentation remain unchanged.
