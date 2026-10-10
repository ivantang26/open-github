# Reviewed project profiles

ChangeMesh's coordinator is profile-driven. RelayBoard and RouteKit use the same contract, attempt, candidate, integration, evidence and publication lifecycle. This is **not unrestricted repository import**.

## Included projects

| Profile | Independent tasks | Shared surface | Combined observations |
| --- | --- | --- | --- |
| RelayBoard | Safe CSV cells; optional header; helpful empty state | `src/export.ts` | 12 |
| RouteKit | Encoded path segments; sorted/encoded query; route-count summaries | `src/url.ts` | 12 |

Both deliberately include a textual conflict. Their optional resolvers are labeled fixtures, not live semantic merge agents. `integration.build` also accepts explicit `resolutions: { "src/file.ts": "complete replacement" }` for an observed conflict. Arbitrary paths, non-conflict replacements and simultaneous fixture/manual resolution are rejected. Original candidates and failed trials remain retained.

## Add a profile in source

1. Put synthetic, dependency-free source under `fixtures/<profile-id>/`.
2. Update `scripts/generate-fixture.ts` to include that fixture, then run `npm run cloud:types`.
3. Define the profile in `packages/projects/catalog.ts` with `parseProfile(...)` and add it to the catalog.
4. Supply source files, contract criteria and path scope; uniquely named task kinds; deterministic patches scoped to each task; and controller-owned observations.
5. Add real-Git tests for the raw integration, any resolution, fresh validation, exact approval, publication and revert. Include negative scope tests.
6. Review and rebuild the controller, Worker and image as applicable. Do not modify a retained project's profile in place.

Each task needs an oracle that references its kind. An observation names a pure exported function under `src/`, bounded JSON arguments, an exact JSON result or a required substring, and the task kinds needed to activate it. Baseline observations have no `requires` entries. `$NONCE` is replaced by a fresh value when checks run.

```ts
{
  name: 'An encoded slash remains inside one segment',
  module: 'url',
  method: 'route',
  args: [['a/b']],
  expected: '/a%2Fb',
  requires: ['safe-segments'],
}
```

Expected values never enter candidate execution. The harness serializes observations within the candidate realm; the controller checks those observations outside it. Numeric and nested-JSON observations have regression coverage. Imports, arbitrary commands, package installation and general build systems remain unsupported. Validation is finite observation, not universal correctness or a security proof.

## Identity and limits

- Project IDs: 3–48 lowercase letters/digits/hyphens, beginning with a letter.
- Profiles: 1–128 bounded text files, at most 1.5 MB of UTF-8 serialized profile data; each source, patch or resolution file at most 100,000 UTF-8 bytes, checked before execution. Task-kind and criterion IDs contain 2–50 lowercase letters/digits/hyphens, beginning with a letter.
- Per project: 128 tasks; up to 16 active attempts; at most 32 candidates in an integration. Per-task retries remain bounded to five attempts.
- Local catalog: at most 32 named projects. Local state is single-process; a controller lock prevents concurrent owners.
- Cloud coordinator state: transactional 60,000-byte chunks, digest-checked manifest, 8 MB hard cap. Replay payloads are also chunked; upload still has a 2 MB request limit.
- Rendezvous: 200 signals per project and 12 per attempt. Weaves: 20 recipes per project, five rehearsals per recipe. These bounded ledgers are not unlimited production storage.
- Request-size, token, turn and runtime limits still apply. A configuration maximum is not a measured throughput guarantee.

A retained project's profile digest is immutable. If a reviewed profile changes, create a new project/data directory rather than silently changing the meaning of existing evidence. The public profile view exposes file names, task choices, limits and fixture labels, **not** expected results or fixture patches.

## Multiple projects

Use the project picker, or the local API:

```http
POST /api/v1/projects
Content-Type: application/json
Idempotency-Key: a-unique-reviewed-creation-key

{"projectId":"routes-review","template":"routekit"}
```

Local `projects.json` retains IDs and profile choices. RelayBoard's original root stays in place for compatibility; new histories use `projects/<id>/`. Creation keys are bound to inputs and retained across restart.

Cloud projects map to separate Durable Objects under `WORKSPACE_ID:projectId`. The owner must pre-seed D1 membership for **each exact project ID** before provisioning. There is no wildcard membership, first-user owner or API-based template upload.
