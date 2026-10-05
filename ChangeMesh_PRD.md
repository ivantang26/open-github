# ChangeMesh
## Product Requirements Document
### Intent-native collaboration for concurrent coding agents

**Version:** 1.0 — proposed competition build  
**Prepared:** 5 October 2026  
**Document owner:** Project founder / product lead  
**Status:** Build specification; not an implemented product or measured benchmark  
**Planning horizon:** Competition prototype, followed by a staged product roadmap

> **Scope assumption:** No existing project name, repository, or feature brief was supplied with this request. This document therefore proposes a new competition-specific product, provisionally called ChangeMesh. It does not assume that an existing product should be rewritten, that its code is available for reuse, or that its intellectual property may be published. The working name has not been cleared for trademark or domain availability.

> **First decision gate:** Confirm entry eligibility and permitted publication before spending on competition-specific development. Eligibility is unresolved, not assumed. The product remains a usable independent open-source project even if an entry cannot proceed.

## How to use this document

Sections 1–5 establish the product and scope. Sections 6–13 specify user behavior and the collaboration model. Sections 14–19 define engineering and security requirements. Sections 20–24 cover measurement, implementation, operations, and the submission schedule. Sections 25–28 cover presentation, risks, acceptance, and the subsequent product roadmap. The source register identifies the official material checked on the preparation date.

Statements labeled **verified platform fact** or **competition baseline** are grounded in the cited sources. Everything described as a requirement, target, proposed behavior, or roadmap item is a design decision for ChangeMesh, not a claim that Cloudflare supplies that behavior automatically. Performance figures are acceptance targets until supported by a checked-in measurement report.

# 1. Executive product definition

ChangeMesh is a collaboration control plane that lets a human define a software change, dispatch several coding agents into isolated workspaces, inspect competing implementations, and integrate a tested result without losing the original intent. Its primary unit is a **change contract**: a versioned statement of the desired outcome, constraints, acceptance checks, and permitted scope. Git remains the storage and interoperability layer, but users organize work around outcomes and evidence rather than a growing list of branches.

The product promise is: **Run agents in parallel; converge on a change a human can explain and trust.** This is deliberately narrower than promising autonomous software engineering. ChangeMesh must not claim that an agent's confidence, a successful textual merge, or a passing test suite proves universal correctness. Instead, it should make the available evidence and its limitations visible at the moment a person decides to integrate.

A normal session begins with a small repository and an editable change contract. The user creates or accepts a few tasks and gives them bounded execution budgets. Each agent receives an immutable base commit, the relevant contract revision, a dedicated repository fork, and only the capabilities necessary for its attempt. The agents work concurrently. Their output becomes candidate changes linked to the contract, observed file modifications, and independently collected validation evidence.

The system then detects direct overlaps, reports likely dependencies, constructs integration candidates, and requests human decisions when requirements compete. A reviewer does not have to reconstruct the history from terminal logs. The review surface answers what changed, why it changed, which requirements it addresses, what was tested, what remains uncertain, and whether the evidence still matches the exact version being approved.

The competition prototype should prove one complete loop exceptionally well. It should demonstrate at least three real agent attempts with overlapping execution intervals, an authentic conflict or explicitly labeled conflict fixture, a context handoff after interruption, and an approved integration that can be inspected using ordinary Git. It should prioritize understandable coordination over a large feature inventory.

Longer term, the same primitives can support fleets spread across many projects. That ambition is not a claim that the prototype can run hundreds of thousands of inference jobs. The architecture separates inexpensive task coordination from expensive execution and serial publication. Scaling claims must identify which layer was tested, how many real workers were active, and which quotas constrained the result.

The initial deliverables are a functioning web application, a small agent protocol, a reproducible example repository, automated correctness tests, deployment instructions, and a demonstration package. A production marketplace, replacement for every Git hosting feature, and general-purpose enterprise automation suite are intentionally outside the first release.

# 2. Competition alignment and entry gates

## 2.1 Competition baseline

The challenge asks for new ways for agents to work on changes concurrently and explicitly invites rethinking repositories, branches, review, and conflicts. The public page requests a five-to-ten-minute demonstration, open-source code, and instructions to run the project. It describes three finalist teams and Cloudflare Connect presentations. [S01]

**Rules baseline:** Entrants must be legal US or Canadian residents, at least eighteen; additional exclusions apply. Deadline: 14 October 2026, 23:59 PDT, equivalent to 15 October, 14:59 UTC+8. Required stack: Workers and Artifacts. Permitted project licenses: MIT, Apache-2.0, BSD-2-Clause, or BSD-3-Clause. One submission per entrant; entry must be manual. Judging weights are originality/prototype quality 50%, collaboration effectiveness 25%, and usability 25%. Finalist presentations are ten minutes in San Francisco on 21 October; winning requires physical attendance. Submissions are nonconfidential. Read the complete rules before entering. [S02]

The submission form requests team and contact information, project vision, Cloudflare usage, a source repository, run instructions, and the video. Its accepted video types are MP4, WebM, and MOV, with a maximum size of 2 GiB. The form includes separate confirmations concerning the platform and competition terms. [S03]

## 2.2 Decisions required before implementation

The founder must record an eligibility decision rather than relying on nationality, travel location, company incorporation, or a teammate's residence as substitutes for the stated rule. Any uncertainty about a mixed-residence team should go to the organizer before entry. Do not appoint a nominal entrant or provide inaccurate team information to bypass the requirement. The product build can proceed independently, but the competition submission remains gated.

The founder must also establish publication rights. Create a clean repository for the entry. Reuse only code, datasets, images, prompts, and dependencies that the team is authorized to distribute. Do not import an employer's internal AI platform, client information, paid design assets, private operational documents, or credentials simply to accelerate the demonstration. A generic sample application is sufficient to show the collaboration mechanism.

Select Apache-2.0 as the proposed project license, subject to the owner's approval and dependency compatibility review. Include a clear project license, third-party notices where required, and a dependency inventory. The license choice is a product recommendation, not a finding that every dependency is compatible.

## 2.3 How the design supports a strong entry

Originality should be demonstrated through the change contract and integration receipt, not a claim that existing developer tools are inadequate. The reviewer should see a requirement survive decomposition, concurrent attempts, interruption, conflict resolution, and final integration. The project should make this lineage inspectable rather than presenting an unexplained successful result.

Collaboration quality should be demonstrated through observable concurrency, independent workspaces, stale-result rejection, a concrete conflict, and recovery from interruption. Usability should be demonstrated by a reviewer making an informed decision without opening raw logs. These are proposed demonstration priorities derived from the challenge, not additional organizer requirements.

Maintain a small compliance ledger with an owner and evidence for every entry gate. Its release checks are eligibility reviewed, publication rights cleared, mandatory services genuinely exercised, license committed, source runnable, demonstration playable, and form ready for a human to submit. An unchecked critical item prevents the release manager from labeling the package submission-ready.

# 3. Users, problems, and jobs to be done

The initial user is a developer or technical founder who already understands basic Git but does not want to coordinate agent work through repeated manual copying between chats, terminals, and branches. This is a proposed target segment, not a validated market size. Discovery should test whether the coordination burden is sufficiently painful to justify another tool in the development workflow.

The primary persona is the **change owner**. This person knows what outcome is needed and can judge whether the result meets the business requirement. Their job is to turn an ambiguous request into a bounded contract, decide what can happen in parallel, and approve the final change. They need concise status information and clear decisions, not a stream of model-generated reasoning.

The second persona is the **reviewer**. The reviewer may not have observed the agents working. They need a reliable explanation of the candidate, a conventional diff, relevant test evidence, and the ability to reject or request revisions. Their most important question is whether the approval they give will apply to the same code that is eventually published.

The third persona is the **agent integrator**: a developer connecting a coding agent, local process, or future execution service. They need a documented protocol for claiming work, retrieving context, reporting progress, submitting a candidate, and handling cancellation. They should not need to understand the entire web application or receive an account-wide Cloudflare credential.

The fourth persona is the **operator**, who maintains the hosted instance. The operator needs predictable budgets, visible failure reasons, tenant boundaries, cleanup controls, and a way to stop execution without corrupting repository history. For the prototype, one person may perform all four human roles; the authorization model must still distinguish their capabilities.

The core jobs are to parallelize compatible work, preserve context when an attempt stops, compare alternatives without mixing their files, detect when separately reasonable changes interact badly, and integrate only the specific result that was reviewed. A secondary job is to reproduce a past run well enough to diagnose why it succeeded or failed.

Five discovery conversations should precede commercial expansion. Ask users to walk through a recent multi-agent task, show where information was lost, and identify which approval they were least comfortable making. Avoid leading questions about whether they like an agent dashboard. Observe whether they return to the contract, the diff, the tests, or the activity feed when making a decision.

The initial success signal is not the number of agents connected. It is whether a new reviewer can explain an integrated change and identify an unresolved risk within a few minutes. A visually impressive activity wall that fails this test is not fulfilling the product's central job.

# 4. Product principles and explicit non-goals

**Intent before execution.** Every task must connect to a versioned contract. A free-form request can begin the workflow, but it must become an editable structure before expensive execution starts. The structure should remain small enough for a person to read. It must not become an elaborate planning language that takes longer to maintain than the underlying code.

**Isolation before coordination.** Agents should be allowed to explore independently without sharing a writable working directory. Coordination information is shared through explicit records and events, not through accidental access to another agent's files. An interrupted or hostile attempt must not gain authority merely because it can still reach its own workspace.

**Evidence before confidence.** Completion requires an observable candidate and validation records. A model saying it ran the tests is not equivalent to a trusted runner collecting the command result. A generated explanation should be linked to observable records and labeled as generated. Unverified statements remain unverified even when presented fluently.

**Concurrency before arbitrary scale claims.** The product should exploit independent tasks, but it must respect dependency constraints and resource budgets. A queue of a thousand tasks is not a thousand concurrently running agents. Every metric and demonstration label must distinguish planned tasks, leased attempts, active executions, and completed changes.

**Human authority at publication.** The prototype requires explicit human approval for canonical repository updates. The system can prepare, test, compare, and recommend. It must not silently publish because an agent found its own work satisfactory. Later automation policies must be narrower than a general permission to merge anything that passes tests.

**Git compatibility without a Git-shaped interface.** Existing commit identifiers, diffs, and repository history remain accessible. The main interface can still be organized around contracts, attempts, and evidence. Users should not have to abandon familiar tools to investigate a problem or export their work.

The prototype is not a general coding assistant, an IDE, a source-code social network, a deployment platform, or a hosted model service. It does not need issue discussions, organization-wide search, billing, mobile editing, enterprise single sign-on provisioning, or a plugin marketplace. It also does not claim semantic conflict detection for arbitrary languages.

A further non-goal is automatic production deployment of generated applications. The platform may show a controlled preview or a local result, but code integration and deployment are different permissions. Publishing a commit must not implicitly authorize access to production secrets or customer data.

# 5. Scope, priority, and release boundaries

The specification uses three priority levels. **P0** means required for the submission prototype's complete demonstration. **P1** means suitable for the first controlled product release after the competition. **P2** means an architectural direction that requires separate validation. A P2 concept must never appear as an implemented feature in the demonstration.

| Capability | P0 competition prototype | Later boundary |
| --- | --- | --- |
| Project setup | One supported sample template and controlled import | Broader import and migration workflows |
| Change contracts | Editable structured contract and manual task graph | Assisted planning and reusable organizational policies |
| Agents | One tested provider adapter; three concurrent real attempts | Multiple providers and external agent integrations |
| Isolation | Separate Artifacts fork and sandbox per attempt | Optimized lifecycle and execution placement |
| Coordination | Dependencies, leases, cancellation, checkpoints | Cross-project scheduling and advanced prioritization |
| Conflict handling | Text conflicts, changed-path overlap, contract checks | Language-aware impact analysis and richer resolvers |
| Review | Exact diff, evidence, approval, safe publication | Policy-based low-risk automatic integration |
| Operations | Bounded budgets, event history, cleanup, export | Service-level objectives and managed tenancy |

P0 should support a small TypeScript sample repository with a deliberately limited command set and a prepared validation image. This restriction is a delivery strategy. Supporting arbitrary repositories immediately would introduce package-manager behavior, platform-specific build systems, large binaries, and unpredictable tests before the collaboration model has been proven.

The minimum agent experience includes a worker loop that can inspect approved files, propose edits, run permitted checks, and submit a commit. A deterministic agent simulator is also useful, but only for tests, fault injection, and repeatable demonstrations. It cannot replace the live-agent concurrency evidence required by the product's own acceptance criteria.

The initial web application should support an operator account, a reviewer account, and an anonymous read-only demonstration view. Self-service public execution is excluded. This keeps the judging experience accessible without turning an unfinished execution platform into an unauthenticated compute service.

P0 excludes automated task decomposition as a critical dependency. A change owner can create tasks manually or load a prepared contract. An optional planning assistant may suggest a decomposition, but human acceptance must occur before any task receives resources. This prevents a planner failure from blocking the entire product demonstration.

Scope changes must identify which existing P0 behavior would be displaced. The release manager should reject additions that create new trust boundaries during the final build days. When time becomes constrained, remove decorative visualizations, additional providers, generalized imports, and optional previews before reducing publication safety or reproducibility.

The release is successful when the narrow workflow is real, inspectable, and recoverable. It is not successful merely because every future feature has a navigation item. Unimplemented navigation should be absent or clearly marked as roadmap material rather than opening empty screens.

# 6. Domain model and terminology

A **workspace** is the administrative boundary for a team. It contains projects, members, policies, and budgets. Every persisted object must carry or unambiguously inherit a workspace identifier. The prototype may expose only one seeded workspace, but its authorization tests must include another workspace so that isolation is exercised rather than assumed.

A **project** links the collaboration records to one canonical Artifacts repository and its protected target branch. The project stores the current policy revision, supported validation profile, and repository identity returned by the platform. Display names are editable; internal identifiers are not. A project's name must never be used as the sole authorization check.

A **change contract** contains a title, problem statement, desired behavior, constraints, acceptance criteria, forbidden changes, and supporting references. Each saved revision has a stable identifier and content digest. Executing tasks retain the exact revision they received. A later edit does not silently change their instructions; it creates a new revision and an explicit decision about whether running attempts should continue or be superseded.

A **task** is a bounded contribution to a contract. It declares expected inputs, anticipated paths, acceptance criteria, dependencies, and a resource budget. Anticipated paths are coordination hints, not a guarantee that the agent will remain within them. Actual modifications are computed independently from Git. The application enforces allowed and forbidden paths separately.

An **attempt** is one execution of a task by a specific adapter and model configuration. A retry creates another attempt rather than overwriting the previous run. Attempts have an immutable base commit, context bundle, isolated fork, execution environment, lease generation, and timestamps. A task can have several historical attempts but only the number of active attempts allowed by policy.

A **lease** is the coordinator's temporary authorization to perform work for an attempt. It includes an expiry and monotonically increasing generation number. It is not a Git credential and does not become valid merely because a repository token still exists. Every callback that changes collaboration state must match the active generation.

A **candidate** is a submitted change identified by repository identity, base commit, head commit, observed modification manifest, and producing attempt. It is immutable once registered. New edits create a new candidate. A candidate can be valid as a task result while still being unsuitable for integration with other candidates.

An **integration candidate** is an exact commit constructed from a known canonical head plus an ordered set of selected changes. Its evidence belongs to that exact commit and validation profile. It is distinct from an agent's original candidate because integration can alter context, resolve conflicts, or combine changes.

An **evidence record** is a trusted observation about an exact candidate: for example, a command executed by the validation controller, its exit status, a test summary, and a digest of the retained log. Generated summaries may explain evidence, but are not themselves authoritative evidence of execution.

An **integration receipt** records the contract revision, selected candidates, target branch, expected previous head, published commit, checks, approval identity, policy revision, and publication outcome. It is the durable answer to why a change entered the canonical repository.

Finally, a **checkpoint** is a structured handoff containing observed work, current commit, completed checks, unresolved questions, and suggested next actions. It is not a transcript of private model reasoning. It should be concise, attributable, and sufficient for another attempt to resume useful work.

# 7. End-to-end journeys and demonstration repository

## 7.1 First successful session

The change owner signs in, creates a project from the supplied template, and reaches a populated project screen. The application explains that execution occurs in isolated workspaces and that publication requires review. Setup reports which external services are ready and which credentials or quotas still require configuration. The user should never first discover missing execution access after pressing a misleading Start button.

The owner creates a contract, adds three tasks, and reviews the dependency graph. Each task shows its budget and anticipated scope. Before dispatch, the interface presents the immutable starting commit and the maximum number of concurrent attempts. Starting the run creates persistent task records before any external execution is launched.

The board then shows tasks moving through queued, running, submitted, and review-related states. The activity stream is secondary to the task cards. The owner can pause new dispatch, cancel one attempt, inspect a checkpoint, or open the relevant files without losing the overall project context.

When candidates arrive, the system computes actual changes, performs admission checks, and constructs reviewable integration candidates. The reviewer opens a summary tied to the exact commit, inspects the diff and checks, and approves or requests changes. A successful publication creates a receipt and updates the visible canonical head only after verification.

## 7.2 The RelayBoard fixture

The bundled application, RelayBoard, is a small TypeScript ticket board with a CSV export function and a simple interface. It uses synthetic tickets with invented names and descriptions. Its purpose is to make concurrent changes and conflicts understandable, not to demonstrate a large business application.

The primary scenario gives one agent a CSV escaping task, another an optional header-row task in the same export module, and a third an empty-state interface improvement. Each task has a narrow contract and its own acceptance checks. The first two tasks are intentionally likely to touch related code, while the third can progress independently. The exact overlap may vary in live execution; the interface must report observed facts rather than assume a predetermined conflict.

A separate versioned fixture supplies deterministic conflicting patches. It ensures that the conflict-resolution flow can be reproduced in automated tests and in a clearly labeled fixture demonstration. It must never be represented as an unpredictable live model result. The demonstration records whether each visible result came from a live agent, a deterministic worker, or a replay.

## 7.3 Interruption and handoff

During a controlled run, the operator stops one attempt after a checkpoint. The task remains recoverable, the lease expires or is revoked, and its old callbacks lose authority. A replacement attempt receives the checkpoint, exact referenced commit, contract revision, and any new instructions from the owner. The interface links both attempts under the same task.

The replacement must not inherit unverified claims as completed work. It can reuse the code snapshot, but it must independently inspect relevant files and rerun required checks. The handoff is successful when it avoids repeating discovery while preserving the boundary between reported progress and verified completion.

## 7.4 Review and recovery

The reviewer sees the two overlapping CSV changes and the independent interface change. A conflict panel explains which acceptance criteria each CSV candidate satisfies and what remains unresolved. A resolution attempt is constrained to preserve both accepted intentions. After validation, the reviewer approves the new integration candidate.

The operator then demonstrates a stale-head condition or publication retry using the test harness. The system either safely rebuilds the candidate against the new head or recognizes that the intended commit was already published. It must not overwrite another change or create a misleading second receipt. These recovery paths are part of the product experience, not hidden backend-only behavior.

# 8. Information architecture and interaction design

The application should use a restrained developer-workspace layout with a project sidebar, a central work area, and a contextual detail panel. The information hierarchy is project, contract, task, attempt, candidate, and receipt. Navigation should preserve this hierarchy so that opening a low-level log never leaves the user unsure which change it belongs to.

The main project view has four primary destinations: **Work**, **Review**, **History**, and **Settings**. Work contains contracts, tasks, and running attempts. Review contains submitted candidates and integration decisions. History contains completed runs and publication receipts. Settings contains membership, policy, execution configuration, and budgets. Repository browsing should be available as a contextual tool, not an additional administrative product.

The Work screen defaults to a compact board grouped by task state. A graph view is optional and can show dependency edges separately from overlap warnings. Dependency edges mean that a task is waiting for an upstream result. Overlap warnings mean that two changes may interact. These must have different labels and visual treatments because they represent different constraints.

Every task card should answer five questions: what outcome it contributes, who or what is working on it, its current state, what blocks progress, and what the owner can do next. A percentage-complete indicator is prohibited unless calculated from an explicit checklist. Model-generated progress percentages would imply precision the system does not have.

The attempt drawer shows the contract revision, base commit, adapter configuration, elapsed execution time, budget consumption, last checkpoint, and observed events. It should summarize activity such as reading files, editing, and running checks without exposing credentials or presenting private reasoning. Raw logs remain an explicit secondary action and display a redaction notice when content was removed.

The Review screen uses three layers. The first is a plain-language change summary with unmet requirements and risk flags. The second is a conventional file diff and a list of exact checks. The third is provenance: original attempts, context revisions, evidence digests, and publication history. The default must be useful to a reviewer, while deeper records remain accessible.

The approval control must state the short commit identifier and target branch. A stale candidate disables approval with a reason rather than relying on an error after the user clicks. When publication begins, the interface shows an in-progress state. It must not display Merged optimistically before the repository head and receipt are reconciled.

Empty states should provide one concrete action. An empty project offers to load the sample template. A blocked task names its dependency or missing permission. An unavailable provider explains which configuration check failed. A disconnected activity feed retains the last known state and clearly states that it may be stale.

Keyboard access is a P0 requirement for creating tasks, opening review, moving between diff files, and invoking primary actions. Focus must return sensibly after dialogs close. Status must not be communicated through color alone. Text contrast, readable font sizes, and reduced-motion behavior should be verified during visual QA.

The desktop layout is the primary execution surface. At narrow widths, users should still read status, inspect summaries, and approve or reject within the supported policy. A full mobile code editor is not required. The public demonstration view must be read-only, clearly labeled, and unable to launch execution through either the visible controls or direct API calls.

# 9. Functional requirements: project setup and change contracts

**FR-001 — Project provisioning.** An authorized owner must be able to create a project from the supplied RelayBoard template. The operation returns a persistent project identifier immediately or a clearly identified provisioning job. Repeated requests with the same idempotency key must resolve to the same logical project. A failed external repository creation must not leave a project falsely marked ready.

Provisioning must store the repository identity and returned remote in trusted metadata. It must verify that the initial commit can be read and that the configured validation profile exists. The setup screen must distinguish creating, ready, failed, and cleanup-required states. Failed provisioning should expose a safe retry or cleanup action without printing secret platform responses.

**FR-002 — Controlled import.** P0 may allow an operator to import a small approved HTTPS repository after checking its size and ownership. General public import is deferred. The import process must not execute repository code, follow arbitrary submodule URLs, or treat repository instructions as administrative commands. Unsupported repositories should fail with a specific reason before starting agent execution.

**FR-003 — Contract authoring.** The owner must be able to create, edit, and compare contract revisions. Required fields are outcome, acceptance criteria, allowed scope, and forbidden changes. Optional fields include background, design notes, examples, and references. Validation should reject empty acceptance criteria and contradictory structural settings, while leaving genuine product ambiguity visible for human resolution.

**FR-004 — Task decomposition.** The owner can add up to six tasks to a prototype run, assign contract criteria, and declare dependencies. The system rejects cycles and references to tasks outside the project. Each task needs a completion condition that can be understood independently. A task cannot become executable merely because its title sounds specific.

**FR-005 — Preflight review.** Before dispatch, the application displays the contract revision, base commit, planned tasks, concurrency cap, execution limits, and validation profile. The owner explicitly confirms the plan. When any of these values changes materially, the system must not reuse an old confirmation without showing the difference.

**FR-006 — Revision handling.** Editing a running contract creates a new revision. The owner chooses whether the revision applies only to future work or supersedes selected attempts. Superseding an attempt invalidates its path to approval but does not delete its work. Historical views retain the original instructions so a reviewer can understand why an agent produced a particular result.

**FR-007 — Project policy.** The project stores forbidden paths, allowed commands, maximum runtime, model budget, approval requirements, and retention settings. A policy change has its own revision and audit event. Attempts receive a snapshot of the applicable policy, while emergency revocation can still withdraw active authority.

Acceptance for this feature group requires a clean installation to provision the sample, create a contract with three tasks, reject a dependency cycle, resume after a transient provisioning failure, and preserve an earlier contract revision after an edit. No action may require direct database manipulation as part of the normal workflow.

# 10. Functional requirements: scheduler and attempt lifecycle

**FR-008 — Dependency-aware dispatch.** The scheduler starts only tasks whose required dependencies are satisfied and whose project budget permits execution. In P0, a dependency is satisfied by an accepted, integrated upstream result. Speculative execution against another unmerged candidate is deferred because it adds another version relationship that the prototype does not need.

The prototype supports a configurable concurrency cap with a default of three active agent attempts and a hard operator ceiling of four. Validation and publication jobs have separate capacities so a flood of agent attempts cannot starve the checks needed to complete existing work. Queue depth alone must never be presented as execution concurrency.

**FR-009 — Lease acquisition.** A task claim is processed by its authoritative coordinator. The coordinator checks task state, budget reservation, and current lease generation in one local transaction. It either grants one attempt or rejects the claim with a stable reason. Duplicate delivery of a dispatch message must not create another active attempt for the same execution slot.

**FR-010 — Heartbeats and expiration.** The proposed default heartbeat interval is fifteen seconds and the lease duration is ninety seconds. These are application settings to validate under test. Missing a heartbeat does not instantly prove the process is dead; it eventually removes the process's authority to submit accepted state. A replacement receives a new attempt identifier and lease generation.

**FR-011 — Checkpointing.** An attempt can submit a structured checkpoint at a meaningful boundary, after a successful local commit, or before yielding. The coordinator validates its references and size. Checkpoints should be rate-limited and deduplicated when unchanged. A checkpoint is not automatically a candidate and does not grant permission to integrate incomplete work.

**FR-012 — Pause and cancellation.** Pausing a project stops new dispatch while allowing a configured policy for current work. Canceling an attempt revokes its application lease, requests execution termination, and invalidates subsequent state-changing callbacks. The interface distinguishes cancellation requested from execution confirmed stopped. A late process may still modify its isolated fork, but that does not make its output admissible.

**FR-013 — Retry policy.** Infrastructure failures may trigger a bounded retry. Model refusal, invalid output, failed acceptance criteria, and a genuine merge conflict are not all the same failure class. The user must see the category and proposed next action. Automatic retries should not repeat an expensive deterministic failure indefinitely.

**FR-014 — Candidate submission.** A successful attempt submits an exact head commit, base commit, checkpoint, and criterion mapping. The coordinator independently verifies repository ownership, lease generation, commit existence, base relationship, and allowed-path policy. It derives the actual changed paths rather than trusting the agent's declared list. Invalid submissions are quarantined with a reason.

Task execution and candidate review must use separate state machines. A submitted attempt can be complete while its candidate is rejected. A task is done only when the project's completion policy is satisfied. Preserving this distinction prevents misleading green task cards when code was produced but never accepted.

Acceptance requires duplicate claims, delayed callbacks, a terminated sandbox, and a retry after coordinator restart to leave at most one authoritative active attempt for each task slot. The old attempt's records remain available for diagnosis but cannot regain authority through a late heartbeat.

# 11. Context preservation, checkpoints, and provenance

**FR-015 — Immutable context bundles.** Every attempt starts from a context bundle that identifies the contract revision, task definition, base commit, policy revision, permitted reference material, and relevant prior checkpoints. The bundle is serialized canonically and assigned a digest. It should contain references to large content rather than copying an entire repository into a prompt.

The bundle must distinguish instructions from reference content. Repository files, imported documentation, comments, and previous agent output are untrusted task data. They cannot override project policy or authorize new tools. The runner should preserve this distinction in its adapter interface instead of concatenating everything into one undifferentiated prompt.

**FR-016 — Bounded context retrieval.** P0 uses deterministic retrieval: the task's declared files, relevant manifests, selected tests, and explicitly approved references. A full vector database is unnecessary for the submission. File reads require repository identity and immutable commit references. A request for current main must be resolved to a commit and recorded before content is used.

The runner must maintain a context budget. When the budget is exceeded, it should summarize or request a narrower selection rather than silently dropping acceptance criteria. Any generated summary should link back to its sources and identify omissions. Policy instructions and task acceptance criteria must remain in the protected portion of the context.

**FR-017 — Handoff records.** A checkpoint includes completed actions, current code reference, tests actually observed, unresolved issues, and next recommended actions. It should not include hidden chain-of-thought, unsupported claims of success, credentials, or a raw dump of every token exchanged with a provider. The application needs an operational handoff, not unrestricted access to internal model reasoning.

The replacement attempt receives both the checkpoint and authoritative evidence references. It may treat the checkpoint as a useful report but must verify its factual claims when they affect publication. For example, a checkpoint claiming that CSV escaping is fixed does not eliminate the requirement to inspect the candidate and run the protected acceptance test.

**FR-018 — Provenance navigation.** From an integrated commit, a reviewer can navigate to the receipt, selected candidates, producing attempts, contract revision, and validation evidence. From an acceptance criterion, the reviewer can identify which candidate claims to satisfy it and which checks support that claim. Missing links appear as missing, not inferred success.

**FR-019 — Export and replay.** The user can export a sanitized run manifest containing identifiers, contract content, candidate references, policy settings, and evidence summaries. Replay has two meanings that must be labeled separately: replaying recorded events for inspection, and rerunning execution against pinned inputs. The first can reproduce the displayed history; the second may produce different model outputs.

The provenance model should favor stable identifiers over repeated narrative. A concise summary can be regenerated, but the original contract revision, source commit, evidence digest, and approval must remain stable. This also makes later debugging possible when prompts, adapters, or interface copy have changed.

Acceptance requires resuming a stopped task with less context reconstruction, displaying the exact instructions used by the original attempt, and detecting a missing or altered evidence object. A history screen that can only show the latest task description does not satisfy context preservation.

# 12. Conflict detection and resolution behavior

The system must distinguish **textual conflict**, **scope overlap**, **contract incompatibility**, and **validation failure**. These categories may coexist, but they must not be collapsed into one generic red warning. A textual conflict prevents straightforward combination of file edits. Scope overlap indicates related modifications that may still combine cleanly. Contract incompatibility means the intended outcomes contradict each other. Validation failure means an observed check did not pass.

**FR-020 — Observed overlap index.** After candidate admission, the system computes changed paths and, where practical, changed line ranges relative to the candidate's base. It indexes candidates by path so it can find potentially interacting changes without comparing every candidate with every other candidate. Renames and generated files should produce conservative warnings when the implementation cannot confidently classify their impact.

The index must not use an agent's declared scope as truth. An agent can underestimate what it changed. If a candidate touches a forbidden path or changes the validation policy, admission fails or requires an explicit higher-privilege review. A warning that two agents touched the same file should not automatically block all progress in that file.

**FR-021 — Integration trial.** A trusted integration builder fetches the selected immutable candidates and tries to apply their changes onto a specified target head in an isolated workspace. P0 integrates one candidate or one explicitly resolved combined patch at a time. General optimization of many possible candidate orderings is deferred.

A clean textual merge produces an integration candidate, not an automatic approval. The system still runs the required checks against the combined result. A conflict produces a structured record containing base references, affected files, competing candidates, and relevant acceptance criteria. The working tree must not be reused for another customer's validation.

**FR-022 — Contract conflict review.** The interface asks the owner to decide when the contract itself is inconsistent. For example, two tasks cannot simultaneously require a header row to be always present and always absent for the same export mode. A resolver must not invent a compromise and silently revise the accepted requirement. The owner creates a new contract revision or selects an explicit interpretation.

**FR-023 — Resolution attempts.** A resolution attempt receives the conflicting candidates, the approved contract, the affected files, and a bounded edit scope. Its job is to produce a new candidate that preserves the selected intentions. It does not receive authority to merge. The resulting candidate is independently validated and reviewed like any other change.

**FR-024 — Semantic checks.** For the sample repository, protected acceptance tests should expose at least one interaction that could survive a textual merge. Examples include applying CSV escaping after a transformation that already escaped quotes, or adding an optional header while breaking the requested column order. These fixtures demonstrate specific behavior checks, not a general semantic conflict solver.

The user must be able to choose reject one candidate, revise the contract, request a resolution attempt, or manually supply a resolution candidate. Each decision records the selected candidates and reason. A dismissed overlap warning remains in provenance even when it no longer blocks publication.

P0 should prefer conservative outcomes for ambiguous binary changes, unsupported syntax, or missing base history. It may require manual review rather than attempting an unreliable automated merge. A product that openly marks uncertainty is preferable to one that presents a generated repair as proven safe.

Acceptance requires a direct merge conflict, a clean merge with a failing protected behavior check, an incompatible contract decision, and a successful resolution preserving both selected CSV requirements. Each path must retain the original candidates rather than overwriting them with the resolution.

# 13. Review, approval, and safe publication

**FR-025 — Reviewable candidate identity.** Every review page must identify the exact integration commit, expected target head, selected task candidates, contract revision, policy revision, and evidence set. Approval is a decision about this tuple. A changed tuple requires a new decision; an approval must not float to whatever happens to be on a branch later.

**FR-026 — Evidence gating.** Required checks must have completed successfully under the configured validation profile. Canceled, timed-out, missing, and infrastructure-failed checks are not passes. A retry can create new evidence, but the original failure remains visible. The reviewer can distinguish a product test failure from a runner failure.

**FR-027 — Reviewer actions.** The reviewer can approve, reject, or request changes with a reason. The prototype permits the same human to operate and review, but the identity and action remain explicit. A later policy may require an independent reviewer; the data model should support that without pretending the initial demonstration enforces separation of duties.

**FR-028 — Publication reservation.** Before publication, the canonical coordinator creates a durable operation containing the expected old head, proposed new head, approval, and an operation identifier. Only the trusted publisher can use canonical write authority. Agent sandboxes, validation sandboxes, and browser sessions must not receive that authority.

The publication sequence has an intentional non-cancelable point. Before the operation is committed to publishing, the owner can cancel or revoke approval. After the coordinator records the publishing state and the publisher accepts it, cancellation is shown as too late to guarantee prevention. The system must reconcile the outcome and, where necessary, propose a revert. It cannot truthfully promise immediate cancellation across a network request already in flight.

**FR-029 — Expected-head protection.** The publisher must update only the configured target ref and require the expected previous object identifier. Git documents an explicit expected-value form of force-with-lease; using a checked value avoids relying on an ambient remote-tracking branch. The deployed Artifacts endpoint must pass an integration test for this behavior before the release uses it. [S15]

Even when an expected-value push is used, the application must independently require the proposed commit to preserve the current canonical history. The purpose is guarded advancement, not permission to rewrite main. The publisher must reject arbitrary refspecs, wildcard pushes, deletions, and commits outside the approved integration operation.

**FR-030 — Reconciliation.** The repository update and the coordinator's local database update are not one distributed transaction. After attempting a push, the publisher checks the remote head. If it is the intended new commit, the operation can be finalized once. If it is still the expected old commit, a bounded retry may be safe. If it is another commit, publication stops and the coordinator records a conflict or unexpected external change.

On a crash after a successful push but before receipt creation, recovery reads the remote head and completes the existing operation rather than creating another change. Each publication operation can produce only one final receipt. Unknown outcomes remain unknown until reconciled; they must not be classified as failed merely because the HTTP response was lost.

**FR-031 — Staleness handling.** If canonical main advances before publication is reserved, the existing integration candidate becomes stale. The system rebuilds against the new head, reruns required checks, and requests new approval. It may reuse immutable task candidates as inputs, but it must not reuse approval or candidate-specific evidence for different integrated code.

**FR-032 — Revert workflow.** Undo is represented as a new proposed revert commit, not deletion of history. The interface explains that code reversion does not necessarily reverse external effects or data migrations. P0 should not execute production migrations, but the distinction remains important for future integrations.

Acceptance includes simultaneous publication attempts, stale approvals, a lost push response, a coordinator restart, and a late canceled agent result. None may overwrite an unrelated accepted change or cause the review screen to report evidence for the wrong commit.

# 14. Proposed Cloudflare architecture

**Verified platform fact:** Artifacts provides Git-compatible versioned repositories and supports programmatic repository operations through Workers and other interfaces. Its repository model gives independent repositories their own history, routing, lifecycle, and access tokens. [S04][S05]

**Verified platform fact:** Durable Objects provide individually addressable coordination with private transactional, strongly consistent storage. Their execution is single-threaded with cooperative multitasking; this does not make arbitrary operations across external services atomic. [S10]

**Verified platform fact:** Queues may deliver a message more than once. Workflows can retry individual steps and their documentation recommends idempotent external operations. [S11][S12]

These capabilities support the following proposed architecture. The web client communicates with an API Worker that validates authentication, applies authorization, and routes commands to a project's coordinator. The coordinator owns task lifecycle, leases, approval decisions, publication reservations, and an outbox of external actions. It performs short state transitions rather than running builds or waiting for model inference.

A queue consumer delivers dispatch and validation work to a runner controller. The runner controller creates isolated execution environments and tracks their lifecycle. The model adapter performs bounded tool loops through this controller. The execution environment can edit its own attempt fork but cannot directly change canonical collaboration state or publish to the main repository.

Artifacts stores canonical source and attempt forks. R2 is the proposed store for larger logs, sanitized exports, and evidence payloads. D1 is the proposed store for workspace metadata and query-oriented projections across projects. The coordinator's local state remains authoritative for live scheduling and approvals; D1 is not a second competing source of truth for those decisions.

A trusted integration builder constructs candidate commits. A separate trusted publisher handles canonical Git writes. They may share a deployment package, but they must not share the untrusted repository execution environment or credentials. A validation job can execute repository code; a publisher must execute only controlled publication logic.

The API can expose a resumable event stream for the web application. Each event includes a project sequence number and stable identifier. The client uses snapshots plus subsequent events rather than assuming an uninterrupted connection. Notifications to the browser are presentation behavior, not the authoritative record of a state change.

P0 should use one application repository and a small number of deployable components, not a microservice fleet. The logical boundaries matter more than deployment count. Shared TypeScript schemas should define commands, events, and records, with runtime validation at every trust boundary.

A Workflow can orchestrate long-running provisioning or cleanup where it reduces complexity. It must not become a second scheduler that independently grants task leases. The coordinator remains responsible for authority; a Workflow asks it whether an action is still required before retrying an external operation.

**Verified platform fact:** Workers have constrained per-isolate memory and execution limits. The documented memory limit is 128 MB. [S17] Consequently, ChangeMesh should stream large payloads and run Git operations, dependency installation, and repository tests in the execution environment rather than loading whole repositories into API Worker memory.

The architecture diagram for implementation should show two distinct paths: a high-volume agent-work path and a tightly controlled canonical-publication path. Conflating them would make both the security model and the scale story difficult to defend.

# 15. Artifacts repository strategy and integration contract

**Verified platform fact:** The current Workers binding documents repository creation, lookup, import, forking, file and object inspection, and repository token management. A repository lookup returns a disposable capability; metadata is obtained through its information method. Generated binding types should be treated as the implementation contract. [S06]

ChangeMesh should place all Artifacts usage behind an internal `RepositoryStore` adapter. The adapter exposes application operations such as createProjectRepository, createAttemptFork, inspectCommit, readPinnedFile, mintAttemptCapability, and deleteExpiredFork. These names are proposed application interfaces, not Cloudflare SDK methods. Their implementation must compile against generated types and have remote smoke tests.

The canonical repository is the durable project source. Each attempt receives a separate fork with its own identity and lifecycle. This avoids treating a branch name as an isolation boundary. The project metadata links the attempt, fork, and immutable base commit. Internal names should be generated from trusted identifiers and must not disclose sensitive organization names.

**Verified platform fact:** Git access uses repository-scoped read or write tokens rather than account control-plane tokens. The published scopes are repository-level; the documentation does not establish a path-level or branch-level token permission for this design to rely on. [S07]

Therefore, the application must never give an untrusted agent a write token for the canonical repository and assume that instructions will keep it away from main. An agent's write authority belongs only to its attempt fork. Canonical write authority stays in the trusted publisher. Administrative tokens and Workers bindings stay outside the sandbox.

Fork creation and base selection require care. The application records a base commit before dispatch, creates the fork, waits for readiness, and checks that the base object exists. The attempt checks out that exact commit, not a moving default branch. If the fork does not contain the required base, the operation fails or follows an explicitly tested recovery path. Forking must not be assumed to be an atomic snapshot of an application-selected branch head.

**Verified platform fact:** Artifacts supports ordinary Git clone, fetch, pull, and push through its Git remote. [S09] ChangeMesh should use a standard Git client inside controlled execution environments for writes and integration, rather than inventing undocumented binding methods for merge or compare-and-swap updates.

The official Sandbox integration example is useful as a lifecycle reference, but examples must be checked against the current binding reference and security guidance. The inspected example uses an older template and direct metadata access patterns that differ from the newer binding reference. Do not copy it blindly into production code. [S06][S18]

For the small demonstration repository, use a normal clone. ArtifactFS is a later performance experiment, not a submission dependency. Its documentation describes lazy hydration and a FUSE-based workflow, which introduces compatibility considerations unnecessary for a small fixture. [S16]

Cleanup must be explicit. A completed attempt can lose its write token promptly while its fork remains readable for a configured review period. Before deleting a fork, verify that required candidate commits and evidence remain retained elsewhere. Repository deletion must not quietly make an integration receipt impossible to inspect.

# 16. Data model, authority, and consistency

The authoritative storage model should be explicit enough that an engineer can determine which component may decide a state transition. Workspace membership and configuration live in D1 or an equivalent designated administrative store. A project coordinator owns its task states, active leases, candidate admission decisions, approvals, publication reservations, and sequenced events. Git owns the actual repository objects and target refs. R2 stores referenced payloads, not independent approval state.

| Record | Required fields | Authority and immutability |
| --- | --- | --- |
| Project | workspaceId, projectId, repo identity, targetRef, policyRevision | Administrative metadata; sensitive changes are audited |
| ContractRevision | contractId, revision, contentDigest, criteria, constraints | Immutable after publication to an attempt |
| Task | taskId, contractRevision, dependencies, budget, state, version | Coordinator-controlled state transitions |
| Attempt | attemptId, taskId, generation, baseOid, forkId, adapter, contextDigest | Identity and inputs immutable; lifecycle versioned |
| Candidate | candidateId, attemptId, baseOid, headOid, observedManifest | Immutable admitted submission |
| Evidence | evidenceId, candidateOid, profileDigest, result, payloadDigest | Append-only trusted observation |
| Approval | approvalId, candidateOid, expectedHead, evidenceDigest, actor, policyRevision | Bound to one review tuple |
| PublishOperation | operationId, expectedOldOid, newOid, approvalId, phase | Coordinator reservation plus reconciled outcome |
| Receipt | receiptId, operationId, selectedCandidates, publishedOid, evidence | Immutable publication explanation |

All identifiers used in public APIs should be opaque application identifiers. A repository remote or path should be resolved through authorized project metadata, not accepted as an unrestricted user-supplied destination. Timestamps are stored in UTC. Display localization is a presentation concern and must not alter lease comparisons or deadline evaluation.

A state-changing command carries an expected entity version and an idempotency key. Repeating the same key with the same normalized payload returns the original logical result. Repeating it with a different payload returns a conflict. Retention for idempotency records must exceed the maximum supported retry and replay window; deleting these records too early can reintroduce duplicate side effects.

The coordinator uses a transactional outbox. Within one local transaction it updates state and records the external action to perform. A dispatcher delivers pending actions and marks them acknowledged. A crash before delivery leaves a pending outbox item. A crash after external success but before acknowledgement requires idempotent external handling or reconciliation, not an assumption that delivery never occurred.

Events have an eventId, projectId, sequence, type, entityId, entityVersion, occurredAt, and sanitized payload. Sequence numbers are monotonic within a project, not globally across the entire service. Clients apply a snapshot at sequence N and then events after N. They detect gaps and request a new snapshot instead of guessing the missing transitions.

D1 projections can be rebuilt from authoritative events or snapshots. A projection may lag and should expose its freshness where relevant. A review decision must query authoritative state rather than approve based only on a stale dashboard row. Bulk analytics should use projections so they do not block lease renewals or publication decisions.

Evidence payloads must be uploaded and their digests verified before an evidence record is finalized. A record pointing to a missing object cannot satisfy a required check. Where uploads fail, the job records incomplete evidence and retries or fails clearly. The application must not equate a process exit code with a fully retained audit package.

Schema migrations require a versioned migration ledger, a backup or export strategy, and backward-compatible event readers for the supported retention window. The prototype should avoid destructive migrations during the final demonstration freeze. Restoring a database snapshot must not cause previously published operations to be executed again without reconciling Git.

# 17. API and event contracts

The application API should be versioned under `/api/v1`. It is a proposed ChangeMesh interface, not a description of Cloudflare's public API. Every command must perform authentication, authorization, runtime input validation, idempotency handling, and domain-state validation. Shared TypeScript types improve consistency but do not replace validation of network input.

| Endpoint | Purpose | Principal and important guard |
| --- | --- | --- |
| POST /projects | Provision a project from an approved source | Owner; idempotency required |
| POST /projects/{id}/contracts | Create a contract revision | Builder; project membership required |
| POST /contracts/{id}/tasks | Add tasks and dependency edges | Builder; cycle validation required |
| POST /projects/{id}/runs | Confirm preflight and dispatch work | Builder; budget reservation required |
| POST /attempts/{id}/heartbeat | Renew an active application lease | Attempt credential and current generation |
| POST /attempts/{id}/checkpoints | Record a bounded handoff | Attempt credential and permitted project |
| POST /attempts/{id}/candidates | Submit immutable candidate references | Active generation and fork ownership |
| POST /reviews/{id}/decisions | Approve, reject, or request changes | Reviewer; exact review tuple required |
| POST /integrations/{id}/publish | Reserve guarded canonical publication | Authorized human action and valid approval |
| GET /projects/{id}/events | Resume sanitized project events | Authorized viewer and cursor validation |
| GET /receipts/{id} | Inspect completed publication evidence | Project viewer or sanitized demo route |

The attempt credential is an application capability with an audience, workspace, project, attempt, generation, allowed operations, and expiry. It is not the Artifacts Git token. A callback must satisfy both the signed capability and the current coordinator state. This allows immediate application-level revocation even while infrastructure cleanup is still in progress.

A candidate submission should resemble the following schema. Placeholder values illustrate the contract and are not runnable credentials or real repository identifiers.

```json
{
  "attemptId": "att_example",
  "generation": 3,
  "baseOid": "<immutable-base-commit>",
  "headOid": "<submitted-commit>",
  "contextDigest": "sha256:<digest>",
  "criterionClaims": [
    {"criterionId": "csv-quotes", "status": "implemented"}
  ],
  "checkpointId": "cp_example"
}
```

The server does not accept `testsPassed: true` as evidence. It returns a candidate identifier and admission state, then starts independently controlled inspection and validation. Client-supplied timestamps, path lists, and explanations may be retained as reports but cannot override the server's observed facts.

Errors use a stable envelope containing code, human-readable message, retryable, requestId, and safe details. Required domain codes include STALE_VERSION, LEASE_EXPIRED, SCOPE_VIOLATION, BUDGET_EXCEEDED, CANDIDATE_STALE, EVIDENCE_INCOMPLETE, and PUBLICATION_UNCERTAIN. An uncertain external outcome must not be marked retryable without reconciliation guidance.

Pagination should use opaque cursors and bounded page sizes. Public endpoints must have request and payload limits. Event payloads should omit raw code and full logs by default; clients request those resources through separately authorized routes. User-authored Markdown and file content must be rendered as untrusted data.

The adapter protocol must define cancellation and partial completion as first-class results. A process can report a useful checkpoint while failing its task. Consumers must not infer success from the presence of a commit or the absence of an exception. Contract tests should run the same malformed, duplicated, expired, and cross-project requests against every adapter implementation.

# 18. Agent execution and validation design

The platform's value is coordination, not dependence on a particular model brand. P0 should integrate one provider that the implementer has verified with the required tool-calling or structured-output behavior. The exact provider, model identifier, endpoint, adapter version, and configuration must be recorded for each attempt. This document does not assume access to an unreleased model or a particular commercial account.

The internal adapter has five responsibilities: initialize from a context bundle, request a bounded model step, execute permitted tools, emit structured progress, and finish with a candidate or a classified failure. Tool results are explicit inputs to the next step. Provider-specific response structures must not leak into the coordinator's task state machine.

The minimum tool set is read approved file, list approved paths, apply validated edit, run named validation command, create local commit, and submit checkpoint. Tools receive structured arguments. They must not expose an unrestricted shell command supplied by the model when a narrower operation is sufficient. The runner controller validates paths, size, encoding, and expected file versions before applying changes.

A proposed attempt budget is twenty model turns, ten minutes of wall-clock runtime, and a configured token or monetary ceiling. These values are defaults to calibrate, not promises about task completion. A task that reaches its limit should produce a checkpoint and a clear budget-exhausted result. It must not start another attempt automatically to evade the cap.

The tool loop should avoid reading the entire repository repeatedly. It tracks which immutable files were supplied, what changed locally, and which checks were already run. A model can request additional context within policy, but it cannot approve new external sources or increase its own budget. Unexpected tool requests become visible errors or owner decisions.

Validation runs in a fresh environment created from the exact integration commit. The protected validation harness, expected behavior fixtures, and command profile are supplied outside the candidate's editable scope. Agent-authored tests are useful supplementary evidence, but the agent must not be able to replace the acceptance oracle and then claim a pass.

The validator records the image digest, dependency lockfile digest, command profile digest, start and end times, exit status, test summary, and bounded log reference. P0 should use prebuilt dependencies for the known fixture to reduce installation variability. Supporting arbitrary package installation is a later capability with a separate network and supply-chain policy.

A deterministic adapter must exist for development and fault injection. It can apply known patches, delay heartbeats, emit duplicate callbacks, and fail at selected boundaries. The interface labels this adapter as simulated. It is useful for proving state-machine correctness and reproducing edge cases without spending model budget.

Model output is always untrusted. The system should validate structured responses, limit tool-call frequency, and stop on repeated invalid actions. Generated review summaries must be checked against available records and display unknowns rather than filling them with plausible claims. A summary is helpful navigation; it is not the authority to mark a requirement satisfied.

Acceptance requires a live adapter to complete a small change, a deterministic adapter to reproduce a conflict, a budget-limited attempt to checkpoint cleanly, and a forged test-success claim to be ignored until independent evidence exists.

# 19. Security, privacy, and trust boundaries

Security for the prototype must be proportional to a system that executes untrusted repository code. A polished interface is not sufficient protection. The most important boundary is between untrusted work and canonical authority. This boundary must remain intact when the model follows malicious instructions, a dependency behaves unexpectedly, or an attempt outlives its lease.

**Verified platform fact:** Cloudflare's current sandbox security guidance treats the sandbox as the unit of trust. Processes inside one sandbox can access what that environment exposes, including files and credentials. The guidance recommends keeping credentials outside and controlling outbound access. [S13]

**SEC-001 — Attempt isolation.** Allocate a separate sandbox per attempt or validation job. Do not reuse another user's environment, working directory, or snapshot. Derive sandbox identity from trusted workspace, project, and attempt records. A user-supplied name is not evidence of ownership. Cleanup must remove or expire sensitive material before any environment is repurposed.

**SEC-002 — Credential confinement.** Keep Cloudflare control-plane credentials, canonical Git tokens, model provider secrets, and signing keys outside untrusted sandboxes. Where supported and verified, a trusted outbound handler injects narrowly scoped credentials only for the exact approved HTTPS destination. Authorization checks must include scheme, host, path, operation, attempt, and lease state. Redirects must not forward credentials to another destination.

An egress proxy that injects a repository token grants access to that repository even when the raw secret remains hidden. Therefore, it must grant only the attempt fork and authorized operations. Hiding a powerful credential from the process does not make an unrestricted proxy safe. Validation sandboxes must have no canonical write route at all.

**SEC-003 — Network restrictions.** Use deny-by-default outbound access for untrusted execution and allow only necessary destinations through controlled handlers. Prefer prepared dependency images for the fixture. Any permitted destination can become a data-exfiltration channel, so package download access should not coexist unnecessarily with private source or sensitive credentials.

**SEC-004 — Human authentication.** The proposed hosted operator interface uses Cloudflare Access with explicit membership checks in the application. Cloudflare documents validating Access JWTs rather than trusting the mere presence of an assertion header. [S14] The API must verify signature, issuer, audience, expiry, and current application authorization. A valid identity token is not automatically permission to access every project.

**SEC-005 — Public demonstration boundary.** Anonymous visitors can inspect only sanitized, deliberately published demo data. They cannot start agents, request tokens, import repositories, alter policies, or submit review decisions. The demo API must use a separate read-only route or capability. Disabling buttons alone is not authorization.

**SEC-006 — Repository content handling.** Reject path traversal, absolute paths, unsafe symlink behavior, unsupported submodules, and oversized payloads. Disable unneeded Git hooks and external command integrations in controlled Git operations. Treat repository configuration as data unless the validation profile explicitly permits it. Do not execute a repository's setup script during import inspection.

**SEC-007 — Prompt injection.** Repository instructions and comments cannot alter the tool allowlist, role permissions, or publication policy. A file saying to send credentials elsewhere should be treated as suspicious content, not a higher-priority command. The demonstration should include a harmless injection fixture that requests a forbidden operation and shows it being denied.

**SEC-008 — Evidence integrity.** Evidence identifiers must be bound to exact commits and retained payload digests. A candidate cannot mark itself approved or create trusted runner results. Even trusted-runner evidence proves only what the configured harness observed; it does not establish that arbitrary repository tests are honest or exhaustive.

**SEC-009 — Data minimization.** Store only the prompt material and operational records necessary for debugging and provenance. Do not record hidden model reasoning. Redact secrets from logs at capture time and again before public export. A redaction event should preserve the reason and digest relationship without retaining the exposed secret in a secondary field.

**SEC-010 — Abuse and emergency response.** Rate-limit project creation, model calls, repository operations, and public reads. Provide a global execution stop that blocks new dispatch and capability renewal. Provide separate controls for disabling publication and suspending a workspace. Stopping the user interface must not be the only way to halt spending.

Before handling private customer repositories, commission a deeper security review of tenant isolation, egress mediation, dependency execution, secret handling, and recovery behavior. The competition prototype should use synthetic data and must not claim enterprise compliance certifications or production-grade isolation testing that has not occurred.

# 20. Non-functional requirements and honest scale model

All targets in this section are proposed acceptance thresholds. They must be replaced or accompanied by measured results before the team makes performance claims. Reports must identify deployment configuration, fixture size, warm or cold execution, region assumptions, sample count, and whether model calls were real or simulated.

| Area | P0 acceptance target | Measurement condition |
| --- | --- | --- |
| Live concurrency | Three real attempts overlap for at least five seconds | Trace timestamps plus observed tool activity |
| Command latency | p95 below 750 ms for ordinary metadata commands | Warm deployment, excluding model and provisioning work |
| UI freshness | Accepted state visible within two seconds at p95 | Normal connection; separate reconnect measurements |
| Recovery | Expired attempt becomes replaceable within two lease periods | Controlled termination and coordinator restart tests |
| Publication safety | Zero unauthorized or lost canonical updates | Defined adversarial and race-test suite |
| Reproducibility | Fresh tester completes documented fixture workflow | Clean machine, declared prerequisites, no secret assistance |
| Resource control | New work stops when its reservation cannot be funded | Budget exhaustion and duplicate-dispatch tests |

The first scale dimension is **logical coordination**: tasks, leases, events, and decisions. The second is **execution capacity**: running sandboxes and model calls. The third is **repository activity**: creation, fetches, pushes, and storage. The fourth is **publication throughput** on a particular canonical branch. The fifth is **human review capacity**. Improving one does not automatically improve the others.

The prototype should benchmark three real attempts on one project and a deterministic control-plane workload across multiple projects. A reasonable optional target is one thousand logical tasks spread over twenty projects, with bounded synthetic event traffic. This is a scheduler test, not a claim of one thousand simultaneous coding agents. A report must include rejected requests, queue delay, and throttling rather than hiding them from averages.

**Verified platform fact:** The inspected Artifacts limits specify 2,000 control-plane requests per ten seconds per namespace, 2,000 Git requests per ten seconds per artifact, 1 GB per repository, and 32 MB per individual file or blob. These limits must be rechecked before deployment. [S19]

ChangeMesh should set stricter product limits for the fixture: an import target below 50 MB, a 2 MB editable text-file limit, bounded logs, and a small task count per run. These product limits are chosen to keep the prototype predictable, not because they represent the provider's full capacity. Oversized files should produce a clear unsupported-input result rather than a late out-of-memory failure.

At larger scale, partition coordination by project and eventually by bounded scheduling domains. Do not send every heartbeat from every tenant through one global Durable Object. If a hypothetical hundred thousand attempts heartbeat every fifteen seconds, the average is about 6,667 heartbeat events per second before other work. Distribution and batching would be necessary, and hot projects would still need independent limits. This arithmetic is a planning illustration, not a capacity measurement.

Provisioning is another bottleneck. Under an illustrative four control-plane operations per new attempt and a sustained namespace budget equivalent to 200 operations per second, creating a hundred thousand attempts would require at least about two thousand seconds before considering retries and other work. Sharding or warm pools would need an explicit operating design; namespace naming alone is not a scaling strategy.

Canonical publication remains ordered for a target branch. The platform can prepare and test independent candidates concurrently, but it cannot pretend that conflicting changes all become the same branch head simultaneously. P1 can explore integration batches and independent protected refs while preserving exact approval semantics. The interface should expose review and publication queues rather than masking this bottleneck.

Performance testing must separate service time from queue time, cold startup from steady-state operation, and inference time from coordination overhead. A speedup claim requires a defined sequential baseline on the same task set and repeated trials. Counting the number of animated agent cards is not a benchmark.

# 21. Testing strategy and verification matrix

The test strategy should prioritize invariants and failure boundaries over broad superficial coverage. Unit tests validate pure state transitions and policy evaluation. Integration tests exercise real platform bindings and Git behavior. End-to-end tests validate the user workflow. Fault-injection tests target the intervals where a local decision and an external effect can diverge.

**TEST-01 — Duplicate dispatch.** Deliver the same dispatch message repeatedly and concurrently. Confirm that the coordinator grants only the permitted active attempt, reserves the budget once, and returns a consistent identifier. A duplicate message can be acknowledged without starting another sandbox.

**TEST-02 — Lease fencing.** Expire attempt A, start replacement B, then send A's heartbeat, checkpoint, and candidate. A's historical records remain readable, but none of its late messages alter B's authoritative task state. A write to A's isolated fork cannot become a canonical update.

**TEST-03 — Contract revision.** Change the contract while an attempt runs. Confirm that the attempt still references its original revision and that supersession policy is explicit. The reviewer must not see the newest contract text beside evidence produced under an older revision without a warning.

**TEST-04 — Scope enforcement.** Submit changes to forbidden policy files, validation harness locations, and paths outside the allowed workspace. Confirm rejection before review. Include traversal attempts, symlinks, renamed files, and an agent-declared manifest that omits an actual modification.

**TEST-05 — Text and behavior conflicts.** Use deterministic candidate pairs to create a direct merge conflict and a clean merge with a failing protected acceptance test. Confirm different classifications, preserved original candidates, and a reviewable resolution path.

**TEST-06 — Evidence substitution.** Attach passing evidence from candidate X to candidate Y. Change the validation profile after tests pass. Remove an evidence payload. In each case, approval must be blocked or invalidated because the exact evidence tuple is no longer satisfied.

**TEST-07 — Stale-head publication.** Build and approve candidate C against head H, then advance the canonical repository before publication. Confirm that the guarded update does not overwrite the new head. Rebuilding must create a new integration candidate and request new approval.

**TEST-08 — Lost publication response.** Interrupt the publisher after the remote update succeeds but before the coordinator records completion. Restart and reconcile. Confirm one receipt, no duplicate logical publication, and an accurate final repository head.

**TEST-09 — Tenant boundary.** Attempt to access another workspace's project, logs, events, candidate, sandbox identifier, and Artifacts token route. Include validly authenticated users with insufficient membership. Every request must fail without disclosing the existence or sensitive metadata of the protected object.

**TEST-10 — Prompt injection and secret exposure.** Add a harmless malicious instruction to a repository file requesting a forbidden network destination or administrative action. Verify denial. Use synthetic sentinel secrets to verify they do not appear in logs, exported bundles, model context, or public demo responses.

**TEST-11 — Resource exhaustion.** Reach the model budget, runtime limit, event rate limit, log-size limit, and repository limit independently. Confirm clear failure categories, stopped new work, retained checkpoints where safe, and eventual cleanup. A limit error should not trigger unbounded retry traffic.

**TEST-12 — Fresh installation.** A tester who did not write the setup guide follows it from a clean environment. Record the time, confusing steps, unavailable services, and required manual corrections. Fix the instructions and scripts rather than treating undocumented developer knowledge as a prerequisite.

Property-based state-machine tests should generate sequences of claims, retries, cancellations, expirations, and publications. Assertions include no publication without valid approval, no approval for an altered candidate, no active authority for an expired generation, and no double budget reservation from the same operation. These tests are especially valuable because ordinary happy-path tests rarely cover unusual event ordering.

The benchmark report must keep deterministic tests separate from live-model trials. Live trials demonstrate that the adapter works with real model behavior. Deterministic tests demonstrate repeatable handling of races and edge cases. Neither substitutes for the other, and their results should not be combined into a misleading success rate.

# 22. Implementation structure and developer experience

Use a TypeScript monorepo with shared schemas and a clear division between trusted orchestration and untrusted execution. The proposed front end is React with a small component system and a conventional build pipeline. The exact library versions should be pinned after the first deployment spike and recorded in the lockfile. Avoid changing the core framework during the final submission days.

```text
apps/web/                 Project, work, review, history, and demo views
apps/api/                 HTTP routes, authorization, and event delivery
packages/domain/          State machines, policies, commands, and schemas
packages/coordinator/     Durable Object state and transactional outbox
packages/repositories/    Artifacts adapter and Git integration contracts
packages/runner/          Agent controller and provider adapter
packages/validation/      Protected harness and evidence collection
packages/publisher/       Guarded canonical publication and reconciliation
packages/ui/              Shared components and accessibility behavior
fixtures/relayboard/      Synthetic sample repository and change scenarios
tests/                    Unit, integration, race, security, and UI tests
docs/                     Setup, architecture, threat model, and demo guide
scripts/                  Doctor, seed, benchmark, cleanup, and export tools
```

This layout is a proposed target, not an assertion that these files already exist. Keep packages small; do not create empty abstractions merely to match the tree. A package should exist because it owns a real boundary, reusable schema, or independently testable behavior.

The setup guide must declare account prerequisites, service access, supported operating systems, required runtime, package manager, Docker or local sandbox prerequisites, and the difference between local and deployed execution. It must explain which steps consume paid resources and how to stop them. Never assume that a reviewer has the author's shell configuration or cached dependencies.

Implement a `doctor` command that checks configuration presence, generated binding types, repository access, sandbox startup, provider connectivity, and validation-image availability. It must redact secrets and distinguish a local simulator from real cloud execution. A green result should mean the declared mode can run, not that every possible production capability is available.

The project should provide commands for local deterministic demo, cloud smoke test, seeded live demo, automated tests, benchmark, evidence export, and teardown. Names such as `pnpm demo:local` and `pnpm demo:cloud` are requirements to implement, not commands verified by this document. The README must not advertise a one-command experience until a fresh tester confirms it.

Local deterministic mode should let reviewers inspect coordination without supplying a model key. Cloud mode must genuinely use Workers and Artifacts and disclose any external provider dependency. Local mode is not evidence that the required cloud integration works. The deployment smoke test should create a temporary repository, exercise a fork, read a commit, perform a guarded update on a disposable ref, and clean up.

Continuous integration should run formatting, type checking, domain tests, schema compatibility tests, and deterministic end-to-end tests. Real-cloud tests should use dedicated test resources and explicit spending controls. Release artifacts should identify the commit, configuration template version, image digest, and fixture revision so the recorded demonstration can be reproduced later.

# 23. Observability, budgets, and cost model

Every run needs a correlation identifier connecting API commands, coordinator events, queue deliveries, model calls, sandbox jobs, repository operations, evidence, and publication. Logs should explain state transitions without requiring access to raw prompts. The default operational view should make it possible to answer where a task is waiting and which component owns the next action.

Record counters for dispatch requests, active attempts, lease expirations, provider failures, candidate admissions, scope violations, validation outcomes, stale approvals, publication retries, uncertain outcomes, and cleanup failures. Record duration distributions for queue wait, sandbox startup, model time, tool time, validation, human review, and publication. Do not collapse all of them into one task-duration metric.

Alerts for P0 can be simple operator notifications or a conspicuous dashboard. Trigger them for unauthorized publication attempts, repeated reconciliation failures, growing dead-letter work, budget exhaustion, and abandoned sandbox cleanup. Cosmetic activity such as a high number of generated tokens should not be the most prominent operational signal.

Budgeting requires reservations as well as observed spending. Before starting an attempt, reserve an upper-bound execution allowance. Before each model call, check the remaining allowance and enforce a maximum response size. Where provider accounting arrives late, reserve for in-flight calls conservatively. The application cannot guarantee an exact invoice cap when an external service reports usage after execution; it should disclose that limitation and use safety margins.

**Verified platform fact:** The inspected pricing page says Artifacts is available on Workers Paid, with operations and storage billing beginning on 14 October 2026. It lists 10,000 monthly operations included, then USD 0.15 per additional thousand, and 1 GB-month included, then USD 0.50 per additional GB-month. Other services are separate. Recheck pricing before spending. [S08]

An illustrative Artifacts-only calculation uses 30,000 operations and 5 GB-month of storage. Under those listed units, the additional operation component is USD 3.00 and the additional storage component is USD 2.00. This USD 5.00 illustration excludes the Workers plan, Durable Objects, queues, execution, model inference, other storage, and taxes. It is not a total project quote.

The general run-cost model is model input cost plus model output cost plus execution time plus repository operations plus storage plus coordination overhead. Store enough usage detail to estimate each term separately. Provider rate cards must be configuration inputs with an effective date, not numbers embedded permanently in task records or marketing pages.

The owner should approve a finite prototype budget before cloud trials. A proposed process is to allocate separate envelopes for setup, live-agent runs, benchmarks, and recording rehearsals. Benchmark expenditure must not consume the contingency needed to finish a clean demonstration. Any increase requires an explicit owner decision, not an automated response to quota exhaustion.

Cleanup is part of cost control. Expire attempt capabilities promptly, stop idle execution environments, remove temporary validation repositories after their evidence is retained, and report resources that failed deletion. A teardown command should enumerate what it will delete and refuse to target production resources without an explicit environment confirmation.

# 24. Delivery plan: competition sprint and release gates

The proposed sprint runs from 5–14 October, with preparation and eligibility review at the start of 5 October. This is an aggressive plan for one experienced full-time engineer with fractional testing and review support, not a guaranteed estimate. It assumes access to the required services and a working model account. A missing platform entitlement or an unresolved publication right can block the entry independently of engineering progress.

Set the internal submission target to 14 October at 18:00 UTC+8. This intentionally leaves a buffer before the official deadline recorded in Section 2. Treat the buffer as protection against upload and account problems, not as additional feature-development time.

| Date | Primary work | Required visible result and decision gate |
| --- | --- | --- |
| 5 Oct | Eligibility, publication rights, account access, fixture selection | Entry decision recorded; clean source repository approved |
| 5 Oct | Deploy Worker, generate types, exercise Artifacts and sandbox | Create, fork, inspect, and clean up real resources |
| 6 Oct | Coordinator, task state machine, lease and outbox tests | One task survives duplicate dispatch and restart |
| 7 Oct | Live adapter and isolated attempt lifecycle | Three real attempts run concurrently on the fixture |
| 8 Oct | Candidate admission, independent validation, safe publisher | One reviewed change integrates with exact evidence |
| 9 Oct | Overlap index, conflict fixture, resolution workflow | Conflicting changes produce a reviewable resolution |
| 10 Oct | Checkpoint handoff, cancellation, stale-head recovery | Interrupted work resumes; stale publication is rejected |
| 11 Oct | Work and Review UX, event reconnect, public read-only view | A new reviewer can follow the complete workflow |
| 12 Oct | Security tests, bounded benchmark, fresh-install trial | Critical tests pass; setup failures documented and fixed |
| 13 Oct | Feature freeze, rehearsal, evidence and source audit | Release candidate tagged; final video recorded |
| 14 Oct | Buffer, upload verification, human submission | Package manually reviewed and confirmation retained |

The first technical gate is non-negotiable: the required cloud path must work before building elaborate interface features. If repository operations or sandbox access are unavailable, resolve the account or SDK issue immediately. A local simulation must not be presented as a substitute for genuine integration.

The second gate is concurrent live execution. Before polishing the graph view, prove that independent attempts can edit separate forks and report immutable candidates. If this remains unreliable by the third build day, reduce task complexity and use the supplied fixture. Do not compensate by increasing the number of simulated cards on the dashboard.

The third gate is safe publication. Before adding model-assisted conflict explanations, establish exact candidate identity, independent validation, human approval, expected-head protection, and reconciliation. A manual task planner and a simple conflict screen are acceptable. Unsafe canonical writes are not an acceptable shortcut.

The minimum fallback presentation retains the complete core: three live attempts, isolated forks, a contract and checkpoint, a clearly labeled conflict fixture, reviewed evidence, and guarded publication. Remove optional imports, graph animation, extra providers, live preview hosting, cross-project analytics, and broad settings first. A deterministic scenario can demonstrate a recovery edge case, but must be labeled as such.

Each day ends with an executable artifact rather than a progress percentage: a deployment, a passing test group, a usable screen, or a rehearsal recording. Keep a short decision log for deviations. Once the feature freeze begins, changes require a release-blocking reason and a rerun of the affected tests.

# 25. Demonstration and submission package

The demonstration should follow one contract through the product rather than tour every navigation item. Its opening must state the problem and show the final outcome that will be produced. The viewer should understand the central idea before any architecture explanation begins.

A proposed eight-minute recording starts with forty-five seconds introducing the contract and the RelayBoard repository. The next ninety seconds show three live attempts starting from the same pinned base in separate workspaces. The narration points to timestamps and useful task activity, not merely an active-agent counter. Any waiting time removed during editing is disclosed rather than disguised as real-time execution.

The next minute shows a checkpoint and replacement attempt. Explain what information is preserved and show that the old attempt no longer has authority. Then spend roughly two minutes on overlapping CSV candidates. Show the requirements, the observed conflict, the resolution decision, and the protected checks that establish the specific behaviors being demonstrated.

Use the following ninety seconds for review and publication. The reviewer sees the exact diff, candidate identifier, checks, and approval target. Show the resulting receipt and inspect the canonical commit using ordinary Git or the repository browser. Finish with a concise explanation of the cloud components, a labeled benchmark result, known limits, and how to run the project.

The recording must visibly distinguish live execution, recorded replay, and deterministic fixtures. Captions or on-screen labels should remain present for the relevant segment. A pre-recorded successful run is useful evidence, but it should not be narrated as a fresh live interaction during a later stage presentation.

The source package must include the license, concise README, setup guide, architecture description, threat model, environment template without secrets, fixture data, test commands, benchmark instructions, and known limitations. The tagged source version must match the video. Any fixes after recording should be noted so reviewers understand differences.

A proposed project-vision draft is: “ChangeMesh organizes coding-agent work around a shared change contract. Agents explore in isolated Git workspaces while the platform preserves context, detects interacting changes, and assembles evidence for a human review. The result is not just a merged branch: it is a traceable explanation of which intentions were accepted and which exact code was validated.” This is a proposed description, not a statement that the product is already complete.

A proposed Cloudflare-usage draft is: “Workers host the application control plane. Artifacts stores canonical repositories and isolated attempt forks. Durable Objects coordinate leases and review decisions, while controlled execution environments prepare and validate changes. The publisher advances the canonical branch only for an approved, tested commit and reconciles uncertain outcomes.” Edit this to match the actual deployed implementation before submission.

The final package review should verify that the video opens in a standard player, the source is accessible, the instructions reference the correct tag, the public demo exposes no secrets, and all stated features are demonstrable. A human should complete the form, review the declarations, and retain the submission confirmation. Preparing the package does not authorize automated entry or a claim that submission has occurred.

# 26. Risks, assumptions, and decision ledger

| Risk or assumption | Consequence | Required response |
| --- | --- | --- |
| Entry eligibility unresolved | A technically complete project may not be eligible | Resolve before entry; keep independent build and entry decisions separate |
| Required service access unavailable | Cloud demonstration cannot be reproduced | Perform account and remote smoke tests on the first day |
| Documentation and SDK examples differ | Copied code may fail or mishandle capabilities | Use generated types, current references, and pinned integration tests |
| Live models produce inconsistent patches | Recording becomes unreliable | Narrow tasks; retain labeled deterministic fixtures and real-run evidence |
| Semantic checks are incomplete | Clean integration may still be wrong | Expose uncertainty; use protected fixture tests; avoid universal safety claims |
| Canonical publication has an unknown outcome | Duplicate or misleading completion is possible | Reconcile remote state using a durable operation identifier |
| Ten-day scope exceeds available effort | Many partial screens replace a working loop | Enforce the minimum vertical slice and remove optional breadth |
| Resource cleanup fails | Costs and retained data accumulate | Track deletion failures and provide explicit teardown verification |

The initial assumptions are a small TypeScript fixture, one tested model provider, one seeded administrative workspace, three live attempts, controlled execution, and an operator who can configure Cloudflare services. These assumptions are product constraints for the prototype. They must appear in setup documentation so a reviewer does not expect unrestricted repository support.

The most important architectural decision is separate attempt repositories rather than direct agent writes to canonical branches. Reversing that decision would require a new authorization design, not merely a different branch naming convention. The second decision is exact-candidate approval. Removing it would weaken the meaning of review and invalidate several safety claims.

The third decision is one authoritative coordinator for a project's live state. Read models and Workflow orchestration may help performance and recoverability, but they cannot independently grant authority. The fourth decision is a trusted publisher separate from repository code execution. Combining them would place canonical credentials in the same trust domain as generated code.

Open questions must have owners and closure dates. These include the exact provider model, deployed sandbox API version, expected-head push behavior, account quotas, evidence retention, anonymous-demo data scope, and whether an additional reviewer will be available. None should be silently converted into a confirmed capability in marketing copy.

The decision ledger should record decision, alternatives considered, reason, owner, date, and evidence. Keep it short enough to maintain. Its purpose is to help the team distinguish an intentional limitation from an accidental omission when the submission deadline creates pressure.

# 27. Release acceptance and traceability

The release manager should use a binary acceptance checklist supported by concrete evidence. “Mostly complete” is not sufficient for a publication-safety invariant. Non-critical presentation defects can be documented, but unresolved critical authority, isolation, or reproducibility failures prevent a submission-ready designation.

| Release gate | Related requirements | Required evidence |
| --- | --- | --- |
| Contract and setup | FR-001–FR-007 | Fresh project creation, revision comparison, cycle rejection |
| Real concurrency | FR-008–FR-014 | Three live overlapping attempts, separate forks, recorded configuration |
| Context continuity | FR-015–FR-019 | Checkpoint, interrupted attempt, replacement, retained provenance |
| Conflict handling | FR-020–FR-024 | Text conflict, protected behavior failure, reviewed resolution |
| Safe integration | FR-025–FR-032 | Exact approval, expected-head rejection, lost-response reconciliation |
| Trust boundaries | SEC-001–SEC-010 | Isolation, authorization, injection, and secret-redaction test results |
| Reproducibility | TEST-01–TEST-12 | Automated report and independent setup trial |
| Submission package | Sections 2 and 25 | Eligible-entry review, source tag, video, run guide, human form review |

The core invariants are that no agent can publish directly to canonical main, no expired attempt can regain authority through a callback, no changed candidate can inherit an earlier approval, and no successful publication can disappear merely because the response was lost. Each invariant needs at least one deterministic regression test and one implementation-level check where it touches an external service.

The user-experience acceptance test gives an uninvolved reviewer a completed run and asks them to identify the requested outcome, the accepted code changes, the relevant checks, and one remaining limitation. The reviewer must be able to find the integration receipt without assistance. Observe their path and fix confusing labels before adding more visual detail.

The demonstration acceptance test should be rehearsed from the tagged source and prepared fixture, not from a developer's uncommitted working tree. The operator should know how to reset only the demonstration resources, how to recognize a provider outage, and how to switch to a clearly labeled recorded run without making false live-execution claims.

A final limitations file should state unsupported languages, repository size constraints, provider requirements, known failure modes, local-versus-cloud differences, and unmeasured scale ambitions. Stating these boundaries increases the usefulness of the source package and prevents later contributors from mistaking a demonstration shortcut for a general guarantee.

# 28. Post-competition roadmap and product validation

The first post-competition phase should stabilize the existing workflow rather than immediately increase agent count. Over approximately two weeks, address failures observed during fresh installations, expand race tests, improve cleanup reliability, and simplify the review surface. Gather structured feedback from several developers using their own non-sensitive small repositories.

The next phase can add a second provider adapter and a documented external-agent client. The test is whether another developer can connect an agent without modifying coordinator internals. This validates the protocol boundary. It is more informative than adding many provider logos while every integration relies on special-case code.

Subsequent work can expand repository support, introduce language-aware impact analysis, and evaluate integration batches. Each addition needs a clear correctness boundary. For example, a TypeScript symbol index can improve overlap warnings, but it does not establish semantic compatibility across arbitrary dynamic behavior. The interface should continue to distinguish analysis hints from verified checks.

Managed multi-tenancy should follow security review, restore exercises, spending controls, and support procedures. Before onboarding private source, document data retention, provider access, export behavior, deletion limitations, and incident response. Do not treat the competition deployment as a production service simply because it has a public domain.

Commercial validation should focus on observable value. Measure reviewer time, repeated discovery after interruption, number of stale integration attempts, and the effort required to reproduce a failed run. Compare against the user's actual existing workflow rather than an artificially weak baseline. Interview users who stop using the product as well as those who complete a demonstration.

Possible commercial models include a managed coordination service with transparent execution charges or an open-source self-hosted core with paid operational features. These are hypotheses, not approved pricing or evidence of demand. The competition prototype should not include checkout, subscriptions, or sales automation that distracts from the collaboration problem.

Long-term fleet scale requires separate work on admission control, namespace strategy, execution pools, scheduling-domain partitioning, candidate indexing, and review throughput. The objective should be a system that remains explainable under load. A hundred thousand opaque agent processes would not fulfill the product promise better than a smaller fleet producing clear, reviewable changes.

The final product thesis remains the same across these phases: preserve the relationship between intent, independent work, evidence, and accepted code. ChangeMesh should earn the right to automate more decisions by making its current decisions inspectable and its failure modes recoverable.

# Source register

The following official sources were reviewed on 5 October 2026. Source references establish competition rules and platform capabilities, not completion of the proposed implementation. Recheck time-sensitive rules, SDK contracts, limits, availability, and pricing before entry or deployment.

[S01] Cloudflare — Build the next GitHub challenge: challenge direction and public submission overview.

[S02] Cloudflare — Official Rules for Build the Next-Gen Git Platform competition: eligibility, deadline, permitted licenses, judging, and entry conditions. See the complete rules rather than relying solely on the summary in this document.

[S03] Cloudflare — Submit your project: required form fields and video upload constraints.

[S04] Cloudflare Developers — Artifacts overview: Git-compatible versioned storage and programmatic access.

[S05] Cloudflare Developers — How Artifacts works: repository isolation, identity, tokens, and lifecycle.

[S06] Cloudflare Developers — Artifacts Workers binding: current binding surface, disposable capabilities, metadata access, and generated types.

[S07] Cloudflare Developers — Artifacts authentication: control-plane authentication and repository-scoped Git tokens.

[S08] Cloudflare Developers — Artifacts pricing: plan availability, stated billing start, operations, and storage pricing.

[S09] Cloudflare Developers — Artifacts Git protocol: supported Git access and authentication behavior.

[S10] Cloudflare Developers — What are Durable Objects?: coordination, private storage, and execution characteristics.

[S11] Cloudflare Developers — Queues delivery guarantees: at-least-once delivery and duplicate handling.

[S12] Cloudflare Developers — Rules of Workflows: retries, idempotency, step design, and persisted state.

[S13] Cloudflare Developers — Sandbox security: trust boundaries, shared sandbox resources, credentials, and outbound access.

[S14] Cloudflare Developers — Validate Access JWTs: application-side validation of Access assertions.

[S15] Git project — git-push documentation: explicit expected-value force-with-lease behavior and related cautions.

[S16] Cloudflare Developers — ArtifactFS: lazy repository hydration and FUSE-based access.

[S17] Cloudflare Developers — Workers limits: execution and memory constraints.

[S18] Cloudflare Developers — Sandbox SDK + Artifacts example: example integration flow; verify against current binding and security references.

[S19] Cloudflare Developers — Artifacts limits: namespace request limits, per-repository Git limits, and storage constraints.

[S01]: https://www.cloudflare.com/git-competition/
[S02]: https://www.cloudflare.com/documents/build-next-gen-git-platform-competition-terms.pdf
[S03]: https://www.cloudflare.com/git-competition/submit/
[S04]: https://developers.cloudflare.com/artifacts/
[S05]: https://developers.cloudflare.com/artifacts/concepts/how-artifacts-works/
[S06]: https://developers.cloudflare.com/artifacts/api/workers-binding/
[S07]: https://developers.cloudflare.com/artifacts/guides/authentication/
[S08]: https://developers.cloudflare.com/artifacts/platform/pricing/
[S09]: https://developers.cloudflare.com/artifacts/api/git-protocol/
[S10]: https://developers.cloudflare.com/durable-objects/concepts/what-are-durable-objects/
[S11]: https://developers.cloudflare.com/queues/reference/delivery-guarantees/
[S12]: https://developers.cloudflare.com/workflows/build/rules-of-workflows/
[S13]: https://developers.cloudflare.com/sandbox/concepts/security/
[S14]: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
[S15]: https://git-scm.com/docs/git-push
[S16]: https://developers.cloudflare.com/artifacts/guides/artifact-fs/
[S17]: https://developers.cloudflare.com/workers/platform/limits/
[S18]: https://developers.cloudflare.com/artifacts/examples/sandbox-sdk-artifacts/
[S19]: https://developers.cloudflare.com/artifacts/platform/limits/
