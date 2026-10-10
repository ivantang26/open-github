# Security boundaries and unverified assumptions

**Do not use private source or advertise production isolation yet.** Local checks exercise policy and bounded tampering probes; no deployed-container penetration test or independent security review has occurred.

## Local mode

The API binds to loopback and checks Host, Origin and JSON input. Optional `CHANGEMESH_OPERATOR_TOKEN` protects operator endpoints; `CHANGEMESH_READ_ONLY=1` disables mutations server-side. Visiting `/demo` alone does not revoke an operator's API access. Local clones separate workspaces, not operating-system privileges. Only trusted deterministic fixtures and controlled regression probes run locally. The live runner rejects `isolated = false` runtimes.

## Cloud mode (implementation, not remote attestation)

- Access JWTs require a fixed HTTPS team issuer, RS256, audience, expiry, subject and email. D1 membership separately binds workspace, project and role. No default or wildcard owner exists.
- Owners administer policy/cleanup/supersession. Builders dispatch and prepare candidates. Reviewers approve/reject/publish but cannot dispatch. Viewers cannot mutate. An owner may operate and review; separation of duties is not mandatory for the prototype.
- Attempt capabilities authorize only a named workspace/project/attempt/generation and callback operations. They expire after ten minutes. Every actual state change checks current lease, latest task slot, and the absolute runtime deadline. Replaying a deduplicated response does not renew authority.
- Provider/account credentials stay in the Worker. The model sees bounded context and reference data, not credentials or unrestricted tools. Repository prose cannot authorize a shell or policy change.
- Artifacts grants have exact origins, paths and smart-HTTP methods, a sixty-second deadline, and read/write purpose. Git tokens are injected by a trusted egress entrypoint, never placed in clone URLs or model-visible environment variables. Redirects are denied. An attempt cannot obtain canonical write authority.
- Attempts, builders, validators and publishers have different container identities. Only fresh validators execute source; they lose Git egress before execution. The publisher never runs repository code.
- Validation expects values, not candidate-authored test verdicts. Its oracle runs outside the candidate process. Image/profile/evidence identities bind review, and missing/tampered evidence blocks publication.
- Output sizes, model turns, context, per-request completion, wall time and token reservations are bounded. Unknown provider responses retain conservative charges. Dollar costs and Cloudflare resource billing are not verified automatically.
- Cloud snapshots redact configured secrets and known token shapes. This is not universal secret detection. Public replay publication is a separate, explicit operator action; manually review every uploaded field and source file.

## Profile, persistence and operator-tool additions

- Public profile metadata excludes fixture patches and expected results. Task scope is enforced separately from contract-wide scope on edits and candidate admission. Named cloud projects require exact pre-seeded owner membership.
- Explicit resolutions are limited to observed conflict files. They do not become authority to change other paths or bypass evidence/review.
- Chunked storage has an 8 MB cap and digest-checked manifest; transactional test doubles do not establish deployed durability.
- Credential-bearing CLI requests stay on the approved HTTPS origin and do not follow redirects. Access identity and internal upload credentials are separate. Artifacts destinations must match the configured namespace before a Git token is sent.
- Smoke cleanup is session-bound; partial failures retain generated resource identities. No script deletes arbitrary account resources.
- `VERIFICATION_ENABLED` defaults off. Only an owner can arm controlled publication-response loss. Disable it outside deliberate recovery testing.
- Spending approvals and conservative local trial reservations reduce accidental repeated calls, but are not Cloudflare billing hard stops or provider invoices.
- Source/video/replay generation is local-only. Configured-secret scanning is a guard, not universal privacy or license clearance.

## Incident controls

Pause new dispatch, interrupt attempts, and disable publication separately. Cancellation revokes authority before termination can be confirmed. A failed container stop emits `cleanup.required`; a stopped-looking UI must not imply that a remote process is dead. Run owner cleanup and inspect platform resources.

`EXECUTION_ENABLED=false` is the deployment-level cloud emergency switch: new execution/publication and attempt grants are denied; the next alarm cancels active authority. Rotate Access policy, membership, capability signing key, provider key, and any operator upload token as appropriate. Preserve pending publication operations and evidence before cleanup. A previously reserved publication may need controlled reconciliation; deleting records is not an undo operation.

## Required remote tests

Attempt public internet, localhost, metadata/private-network access and redirects; try expired or cross-project grants; probe container/VM escape behavior; confirm no provider/canonical credentials are present; cancel during a Git request and during provider inference; inject duplicate callbacks and coordinator restarts; forge runner output; alter retained evidence; reject stale-head pushes; lose the publication response; verify cleanup after partial provisioning. Repeat authenticated HTTP role tests against Access and D1, not just local pure functions.

The generated SDK types and Worker bundle do not prove any of these deployment properties. The base/shim references are digest-pinned, but the actual built and deployed image still must be executed, scanned and inspected. `.dockerignore` prevents local data, PRDs, keys and node_modules from entering the image build context.
