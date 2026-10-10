# Competition release gates

**2026-10-07: the expanded local deterministic prototype and local draft artifacts are verified. The competition entry is not submission-ready.** Implementing a deployment or live-agent tool does not demonstrate its operation.

The machine-readable ledger has **six recorded local gates and eight open external gates**. These counts are not readiness percentages or winning odds.

| Gate | Current status |
| --- | --- |
| Local regression | **Recorded:** 84 tests, four browser tests, typecheck, build and zero-advisory audit |
| Worker typecheck and Worker-only bundle | **Recorded:** compilation only; no container execution or deployment |
| Current-source local video | **Recorded:** 361.16 seconds, twenty captioned scenes; deterministic automated UI actions, no audio |
| Standalone read-only replay | **Recorded:** RelayBoard and RouteKit, retained receipts, no external requests/browser errors, mutation refusal |
| Draft source archive | **Recorded:** 129 source/documentation files, plus package status and manifest; no PRDs, secrets, operator settings or runtime data |
| Same-machine clean extraction | **Recorded:** fresh `npm ci`, build and 84 tests; not independent-person evidence |
| Full container image build | **Blocked:** no Docker engine. Registry digest pinning is not a successful image build |
| Real cloud Git/publication/recovery | **Blocked:** actual resources, configuration, identity, Access membership and approved finite spending required |
| Three real overlapping model attempts | **Blocked:** no real provider run. Scripted providers and fixture broadcasts do not count |
| Deployed Access/membership/egress/isolation tests | **Unverified:** local policy tests do not establish deployment safety |
| Five paired live benchmark trials | **Unverified:** only historical deterministic fixture timings exist |
| Independent-person clean-machine installation | **Unverified:** same-machine archive extraction does not close this gate |
| Eligibility, ownership and Apache-2.0 approval | **Owner decision required:** neither legal eligibility nor publication rights are inferred |
| Tagged source, approved public video and submission | **Not performed:** source changes remain uncommitted; no new tag, verified public links or human submission |

## What changed in the local prototype

- Named, retained projects; RelayBoard and RouteKit; reviewed dependency-free TypeScript profiles rather than a CSV-specific runner.
- Task-specific scopes, controller-owned JSON observations, larger bounded task/concurrency/selection limits and an eight-independent-attempt regression.
- Explicit replacement files for real conflicts, with actor/digest provenance, without discarding original candidates or failed trials.
- Additive project navigation, keyboard/focus/responsive fixes and self-hosted fonts; the existing forest-themed interface is preserved.
- Source-bound verification, six-minute recording, standalone replay, draft packaging and fresh-extraction tools.
- Cloud configuration/preflight, image verification, authenticated smoke/exercise, controlled response-loss and conservative spending/provider measurement tools. These are **implemented but remotely unverified**.

## Evidence rules

`docs/release-evidence.json` references the observed local reports in ignored `release/`. Reports and recordings stay separate from source. A fresh checkout/archive must regenerate the referenced local artifacts; a ledger entry is not a substitute for an accessible report.

`npm run release:check` checks references, explicit JSON failures and recorded implementation digests. It intentionally exits nonzero while external gates remain open. It does **not** establish report authenticity, exhaustive security, legal truth, independent review or universal artifact freshness. Compare archive/video/replay hashes with their companion reports; rerun affected checks after changing their inputs.

The default archive is a **draft**, not approved for public distribution. Final packaging requires current passing local verification, a current hash-matched 5–10 minute recording, owner approval, a clean tagged source tree and completed pre-submission gates. The final publication/submission gate is a separate human action. An approval JSON shape is not a legal certification.

## Remaining external acceptance

1. Enable a real Docker engine; build and execute the image, inspect its digest and security properties.
2. Configure approved Cloudflare resources, Access/D1 identities and finite spending. Deploy the full stack, not just the Worker bundle.
3. Retain authenticated deployed Artifacts Git/expected-head, concurrency, R2/image and controlled lost-response evidence. The hook simulates **post-push response loss**, not process death or cold-start recovery; test those separately.
4. Exercise deployed role separation, token revocation/replay, malicious evidence, egress/escape attempts and cleanup after partial failure.
5. If making real-agent collaboration claims, show three overlapping successful real-provider request intervals with admitted candidates, meaningful signal response/code adaptation, a replacement handoff and five comparable sequential/parallel benchmark pairs. HTTP overlap is not GPU overlap, and a retrieved signal is not proof of collaboration effectiveness. Keep actual costs, failures and human-review uncertainty visible.
6. Obtain an independent installation, owner eligibility/license/publication decisions, anonymous repository/video access and the exact release tag. Publish and submit only with authorization.

The three-agent and five-pair targets come from the project's PRD acceptance goals, **not additional explicit organizer rules**. The competition requires Workers and Artifacts, open source, run instructions and a 5–10 minute demo. See the [entry draft and official links](competition-entry.md).

## PRD coverage mapping

- **FR-001–007:** controlled provisioning, contracts, tasks, preflight, selected-attempt supersession and policy revisioning exist. Named reviewed profiles extend provisioning; unrestricted/private import and full retention administration remain outside this prototype.
- **FR-008–014:** confirmed dependency dispatch, reservations, lease/deadline fencing, checkpoint/cancel/retry, observed candidate admission and callback endpoints exist. Real inference concurrency and remote failure classifications remain unverified.
- **FR-015–019:** pinned context, bounded tools, retained handoffs, provenance and recorded replay/export exist. Redaction is limited; an independent installation and remote handoff remain open.
- **FR-020–024:** overlap detection, full-tree integration, conservative mixed-revision rejection, explicit fixture or replacement-file resolutions and controller-owned observations exist. No general semantic solver or universal acceptance oracle is claimed.
- **FR-025–032:** exact review, evidence gating, decisions, publication reservation, guarded Git writes, bounded reconciliation, staleness and current-receipt revert exist. Deployed Artifacts semantics still require actual execution evidence.

Both supplied PRDs remain unchanged. See [current verification](verification.md) and [limitations](limitations.md).
