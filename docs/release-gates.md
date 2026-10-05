# Competition release gates

**Status: implementation advanced; not submission-ready.** A buildable cloud path is not remote execution evidence.

| Gate | Current status |
| --- | --- |
| Supplied requirements read | Both PRDs reviewed and preserved |
| Local intent-to-receipt loop | Tested with real Git and browser regressions |
| Context/revision/dependency/revert additions | Implemented; local regression coverage |
| Live adapter + hosted coordination code | Implemented; scripted-provider and policy tests only |
| Worker typecheck and Worker-only bundle | Verified locally |
| Full container image build | **Blocked: Docker unavailable** |
| Real Workers, containers, Artifacts, D1 and R2 deployment | **Open: credentials, entitlements and reviewed configuration required** |
| Remote Git expected-head + lost-response recovery | **Open: must pass before cloud publication is trusted** |
| Three actual overlapping model attempts | **Open: no live model call has been performed** |
| Deployed Access/membership/egress/isolation tests | **Open: unit tests do not establish deployment safety** |
| Five paired live benchmark trials | **Open: only deterministic local measurements exist** |
| Independent clean-machine installation | **Open** |
| Eligibility, ownership and Apache-2.0 approval | **Owner decision required** |
| Tagged recording, source publication and human submission | **Not performed** |

## PRD coverage mapping

- **FR-001–007:** controlled provisioning, contracts, tasks, preflight, selected-attempt supersession and policy revisioning exist. Provisioning is synchronous; optional generalized import and full retention configuration are excluded.
- **FR-008–014:** confirmed dependency dispatch, reservations, lease/deadline fencing, checkpoint/cancel/retry, observed candidate admission and external callback endpoints exist. Real inference concurrency and remote failure classifications remain unverified.
- **FR-015–019:** context digests, bounded tools, retained handoffs, provenance and recorded replay/export exist. Redaction is limited; independent replay/install checks remain open.
- **FR-020–024:** overlap detection, full-tree integration, conservative mixed-revision rejection, explicit deterministic resolution records and controller-owned semantic observations exist. No general semantic solver or generic resolution agent is claimed.
- **FR-025–032:** exact review, evidence gating, decisions, publication reservation, guarded Git writes, bounded reconciliation, staleness and current-receipt revert exist. The deployed Artifacts endpoint must still pass the mandated expected-head integration test.

The machine-readable ledger is `docs/release-evidence.json`. `npm run release:check` validates references and reports open gates; it does not independently certify an attestation. Add real sanitized evidence before changing a gate to verified. Never substitute mocks, screenshots or typechecking for live execution or security results.
