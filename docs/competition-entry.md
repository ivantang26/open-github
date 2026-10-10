# Competition entry draft

**Draft only.** The code and local recording are not a certification of eligibility, licensing, public access or deployed execution. Do not submit claims that the evidence ledger does not support.

## Project

**ChangeMesh** — Independent work. Shared intent.

### Short description

A Git-native workspace where parallel coding agents share a versioned intent, retain immutable fragments, rehearse alternative integrations, and publish only the exact result a person approves.

### Longer description for the owner to adapt

Most agent workflows leave reviewers with a pile of branches and an unexplained merge. ChangeMesh keeps the reason for the change beside the code. A contract pins accepted outcomes and scope; each independent attempt retains its base, instructions, policy and checkpoint. Scoped rendezvous notes help discuss shared surfaces without changing authority.

A weave is a reviewable possible future: a pinned selection of immutable fragments, rehearsed in real Git without moving main. Conflicting and validated alternatives remain side by side. Protected observations come from a controller-owned oracle, not an agent's self-reported check verdict. Approval binds the exact commit, expected main head, candidates, contract, policy and evidence. Publication produces a reconciled receipt rather than an unexplained branch update.

The source includes a Cloudflare architecture using Workers and Durable Objects for coordination, Artifacts for canonical and per-attempt Git repositories, Containers for execution, Access/D1 for authorization and R2 for evidence. **That deployed path still needs actual execution evidence.** The recorded local demonstration is explicitly deterministic and covers RelayBoard and RouteKit; it does not pretend fixture broadcasts are real-agent conversation.

## Demonstration assets

```sh
npm run build
npx playwright install chromium
npm run demo:record
npm run demo:check
npm run verify:local
npm run release:package
```

- `release/demo-local.webm`: captioned, approximately six-minute browser walkthrough of actual local Git workflows. No audio narration; captions are burned into the recording.
- `release/demo-recording.json`: measured browser video duration, SHA-256, source fingerprint, scene timings and evidence boundary.
- `release/replay/`: self-contained read-only viewer; run `node server.mjs` inside it. No npm install, Git write or external fonts are needed.
- `release/mesh-weave-comparison.png`, `release/routekit-reviewed.png`: real UI captures.
- `release/changemesh-draft-source.zip`: source, notices, run instructions and a file/digest manifest. No credentials, operator settings, runtime data or supplied PRD documents.
- `release/package-manifest.json`: archive hash and companion artifact hashes.

These ignored artifacts are generated locally. They are **not automatically uploaded, source-controlled or publicly accessible**. The owner must inspect them and decide what to publish. A preview under 300 seconds is labeled a preview and does not satisfy the organizer's video-length requirement.

## Video narrative

The recorder contains twenty scenes: shared intent; contract; preflight; independent attempts; checkpoint provenance; scoped discussion; raw weave; real conflict; labeled fixture resolver; comparison; exact diff; protected evidence; approval; publication; receipt; project switch; RouteKit run; explicit conflict edit; second receipt; limitations/read-only replay.

Before making the final competition video, add or replace footage with the **actual deployed Worker + Artifacts run**, image/evidence identities, real provider intervals and a meaningful coordination example. Keep the final video between **5 and 10 minutes**. If no real model run exists, do not describe local fixture workers as autonomous agents. If a fixture resolved a live conflict, say so.

## Required owner actions

1. Read the official rules. Confirm legal US/Canadian residency, age 18+, applicable exclusions, eligibility and rights to every submitted asset. Do not infer eligibility from a GitHub profile.
2. Resolve the proposed Apache-2.0 license and publication rights, including any employer/third-party rights. `NOTICE` does not automatically license the supplied PRDs.
3. Build and test the real image; deploy the complete deterministic workflow and retain authenticated remote evidence. Workers **and** Artifacts must genuinely be part of the entry.
4. Capture live-agent evidence if making live collaboration claims. Three overlapping agents and five paired live benchmarks are **internal PRD targets**, not additional explicit organizer requirements.
5. Review security, costs, retained resources and every public export. Keep secrets out of video, logs, source, environment screenshots and browser URLs.
6. Commit and tag the exact source being demonstrated. Verify the repository is anonymously readable, the tag exists, and the README works for an independent installer.
7. Publish the reviewed 5–10 minute video and source only with authorization. Verify those links without a signed-in session.
8. Fill in the official form manually. Confirm all representations and retain the submission confirmation. Packaging never submits the entry.

The observed origin is `https://github.com/ivantang26/open-github`; the anonymous repository API check still returned HTTP 404 (`Not Found`) on 2026-10-07. This is a candidate source location, **not a claim that it is public or ready**. No release tag is created automatically.

## Organizer requirements and judging

- Workers and Artifacts, an open-source repository, run instructions, and a 5–10 minute demonstration.
- Deadline: **October 14, 2026, 11:59 p.m. PDT**. Recheck the official page before submission.
- Judging: originality/prototype quality **50%**, collaboration effectiveness **25%**, usability **25%**.

Sources reviewed during the project audit:

- https://www.cloudflare.com/git-competition/
- https://www.cloudflare.com/git-competition/submit
- https://www.cloudflare.com/documents/build-next-gen-git-platform-competition-terms.pdf

## Final-package guard

`release:package` produces a local **draft** by default. `--final` additionally requires a clean tagged source tree, completed pre-submission evidence gates and a locally configured owner approval file. The final submission gate remains a separate human action. Neither the JSON approval nor the gate checker independently establishes legal truth.

Example file shape, with **all decisions requiring the owner**, is in `docs/release-approval.example.json`. Store the actual file under ignored `.operator/` and set `CHANGEMESH_RELEASE_APPROVAL` to its path. Never change false to true merely to make a check pass.
