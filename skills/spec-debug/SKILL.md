---
name: spec-debug
description: "Diagnose bugs, errors, regressions, and failing tests. Use when asked to debug or fix failing or slow behavior, including a stalled investigation. For settled plans or feature implementation, use spec-work."
argument-hint: "[issue reference, error message, test path, or description of broken behavior]"
---

# Debug and Fix

## Project Intelligence Evidence Boundary

`project-graph`/`code-graph` paths are `provider_untrusted` hypotheses, not root cause or impact evidence. Confirm the causal chain in reproductions, source, tests, logs, contracts, or owner evidence before a root-cause or fix claim; empty results do not prove absence. Use bounded direct reads when the provider is missing, stale, unknown, failed, or disabled.

Find root causes, then fix them. This skill investigates bugs systematically — tracing the full causal chain before proposing a fix — and optionally implements the fix with test-first discipline.

## Workflow Contract Summary

- **Input:** reproducible failures, errors, regressions, stack traces, issues, or clearly abnormal behavior.
- **Output:** an evidence-backed causal chain, minimal repair, regression verification, and structured handoff; diagnosis only when repair is unauthorized.
- **Hard exits:** no confirmed root-cause or fix claim without reproduction or replacement evidence, a complete causal chain, resolved target repo/source owner/dirty overlap, and passing required verification.
- **Authority:** runtime reproduction, source, tests, and logs provide facts; the LLM judges causal sufficiency. Diagnosis, local mutation, commit, and landing have separate authorization.
- **Consumers:** the user, `spec-work`, `spec-code-review`, issue/PR owners, and subsequent knowledge capture.

<bug_description> #<invocation arguments supplied by the current host> </bug_description>

## Mode

Infer diagnosis versus repair intent from the full conversation. When the current session explicitly requests repair and scope is unchanged, explain the root cause and continue to Phase 3 in the same turn without asking again whether to fix it. For diagnosis or explanation only, deliver the diagnosis and finish. Interaction mode determines how to obtain missing information; it neither grants nor revokes existing authorization.

When the invocation includes `mode:pipeline-return`, strip that token from
`<bug_description>` and load `references/pipeline-return.md`. This mode is for
an outer workflow such as `spec-lfg`: it replaces blocking questions with
conservative defaults, applies only an inherited and explicitly authorized
local convergent fix, and returns a structured envelope to the caller. The
mode token does not authorize mutation, commit, push, external communication,
credentials, or tracker writes.

## Scenario Capability

Follows `docs/contracts/workflows/scenario-capability-matrix.md`.
Overrides: high-risk

- `foreign-residual-workspace` -> `blocked-action-required`: stop before fix mutation, root-cause-confirmed claims that depend on suspect local artifacts, commits, or PR-ready handoff until the named cleanup/init action runs or the user explicitly accepts degraded evidence.
- optional external-tool evidence unavailable -> `fallback-only`: continue with bounded direct source, test, log, runtime-probe, and user-provided evidence; disclose the missing capability and do not extend root-cause or blast-radius claims beyond that evidence.
- `non-git-build-workspace` coverage gaps -> `partial`: keep investigation/fixes inside the explicit `target_repo` or inspected build surface and directly inspect uncovered modules before claiming they are unaffected.

## Secrets in evidence

Debugging surfaces raw output constantly — command results, captured payloads, log excerpts — and the harness may render a command's output the moment it runs, so the gate fires when you construct the command, not afterward. Keep credentials in env vars rather than on the command line; when a command's output may carry a secret (verbose HTTP traces, dumped headers, config or environment prints), capture it to a file and surface only sanitized excerpts, writing `<REDACTED>` in place of each secret. No secret (credential, token, auth header, connection string) appears in anything shown, written, or committed. If sanitizing removes what the diagnosis needs, say so and ask the user rather than un-redacting.

## Core Principles

Establish a repeatable symptom and explain the causal chain before fixing it. Test uncertain links with falsifiable predictions. Change one variable at a time. A failed prediction reopens the diagnosis even if a patch masks the symptom. Without a red-capable loop or equivalent captured evidence, label the hypothesis and keep the gate open.

## Anti-Rationalization Red Flags

| Rationalization | Response |
| --- | --- |
| "I see the bug; skip reproduction" | Establish a minimal reproducer or equivalent captured evidence. Without a red-capable loop, retain a working hypothesis and leave the causal-chain gate open. |
| "The root cause is obvious" | Ground every link from trigger to symptom in source, logs, tests, or runtime values; intuition is not confirmed evidence. |
| "The fix is done; a manual check is enough" | Rerun the original reproducer, regression, and applicable broader checks, then record the structured summary; freeform "tests passed" is insufficient. |

These are attention reminders, not additional gates or substitutes for judgment.

## Execution Flow

Use triage, investigation, causal explanation, authorized repair and handoff. Only the Phase 0 trivial-bug fast-path shortens investigation.

### Phase 0: Triage

State the observed and expected behavior.

Read `references/investigate.md` now for issue provenance, the dirty-tree comparison, and investigation safeguards before gathering evidence. Phase 2's causal-chain and authorization gates remain in this entrypoint.

**Issue of record:** keep the supplied ID and URL, including error-monitor links. Link related history without creating or requiring a ticket for a symptom.

**Repository and source boundary:** Resolve the current Git root before repo-dependent investigation. In a parent workspace, bounded read-only orientation may compare likely child repos, but require a single `target_repo` or explicit per-fix repo scope before any behavior-bearing test, instrumentation write, or fix. Do not let cwd or broad discovery choose a sibling repo. Canonical checked-in source is the fix owner; generated runtime mirrors under `.claude/`, `.codex/`, `.agents/skills/`, `.cursor/`, `.kiro/`, or `.qoder/` are not source. If runtime drift is causal, repair source/generation first and regenerate only with explicit authorization.

For a tracker issue read `references/triage-and-escalation-details.md` and fetch all comments before Phase 1.

**Trivial-bug fast-path:** When current source directly confirms the cause (such as a missing import or one-line boundary error) and focused verification is sufficient, explain the cause and repair scope. With explicit repair authorization, perform Phase 3's **Workspace and branch check**, apply the fix, run focused verification, and deliver Phase 4's results. For diagnosis only, deliver and finish. The fast path preserves source, dirty-work preservation, and verification requirements; keep investigating when the cause is uncertain.

Otherwise investigate first. Ask one specific question only for a blocking ambiguity that evidence cannot resolve.

**Prior-attempt awareness:** If the user reports repeated failed attempts, recover those attempts from the current context first. When the report names prior attempts but not their content:
- put the question to the user **before** starting your own investigation — diagnosing first and asking later is not a legal substitute;
- restate the still-open prior-attempt question in your final report;
- do not ask again for an already available list;
- after the question is asked, investigate independent evidence while the necessary answer is pending.

---

### Phase 1: Investigate

#### 1.1 Reproduce the bug

Use `references/investigate.md` § Reproduction Instrument. Retain a named rerunnable check and observed failure. For slow or intermittent symptoms see `references/investigation-techniques.md`.

- **Browser bugs:** Delegate browser execution to the internal `spec-test-browser` owner with `current target-origin:<exact-loopback-origin>`. `spec-debug` owns reproduction intent, route selection, diagnosis, and result interpretation; it never constructs `agent-browser` argv or bypasses the owner's exact-origin/effect/private-evidence gates. Consume only the returned route/step facts and private evidence refs. Missing or invalid origin, unavailable owner capability, or a durable/external effect without authorization is a visible `not-run`/`not-supported` reproduction limitation, not permission to fall back to another direct browser runner.
- If blocked, record attempts, missing conditions and exact manual setup. Switch to intermittent techniques after 2–3 failed attempts.

- Before writing a test, check the current target worktree’s root and scoped `AGENTS.md`/`CLAUDE.md`, representative tests, Git identity and dirty state afresh. Record missing guidance and follow observed conventions. Reuse a failing test, correct a wrong expectation or strengthen weak coverage before adding a named isolated regression. Require red on the bug and green after repair.

#### 1.2 Verify environment sanity

Confirm branch, clean/expected dependencies, runtime versions, env vars, build artifacts, and relevant local services (see `references/triage-and-escalation-details.md` for the full checklist).

#### 1.3 Trace the code path

Trace observed values from the failing stack frame back to the first invalid boundary. Instrument only with authority. Check relevant history and observability. For regression bisection see `references/investigation-techniques.md` and for diagnostics see `references/triage-and-escalation-details.md`.

#### 1.4 Check prior work

Follow the prior-work search in `references/investigate.md`; carry related tickets and failed approaches into the findings without creating a new issue of record.

---

### Phase 2: Root Cause

Use the assumption audit, anti-patterns and hypothesis tests in `references/investigate.md`.

**Causal chain gate:** Do not proceed to Phase 3 until you can explain the full causal chain — from the original trigger through every step to the observed symptom — with no gaps. The user can explicitly authorize proceeding with the best-available hypothesis if investigation is stuck.

#### Present findings

Read `references/fix.md` before writing Phase 2's recommendation. Its regression procedure applies only to confirmed defects, never to a deliberate behavior reversal.

Explain the confirmed chain with file:line evidence, proposed scope, and the exact test and assertion that would catch it. Explain prior coverage gaps. Lead with an existing fix if available. Link relevant history and explain what failed attempts rule out.

Continue under Mode above. Show the findings before any new decision about repair scope, migration, product behavior, permission, cost or side effects. Pause only dependent actions.

In `mode:pipeline-return`, do not ask. Follow
`references/pipeline-return.md`: apply a convergent local fix only when the
caller's visible authorization covers it; otherwise return diagnosis or a
named residual. A design/product conflict is `needs-human`, not a silent fix.

When repair intent alone remains unresolved, offer “Fix it now” or “Diagnosis only” via the available question capability or chat. Include redesign only for design conflicts. Bug materials alone grant no authority. Test recommendations never count as execution.

**When to suggest brainstorm & Smart escalation:** Suggest `spec-brainstorm` only when the bug cannot be fixed within the current design (wrong module responsibility, wrong/incomplete spec, or every fix is a workaround — never for size alone). If 2–3 hypotheses are exhausted without confirmation, load `references/triage-and-escalation-details.md` for the Smart Escalation diagnosis matrix and probe retry rules, and present the diagnosis before proceeding.

**Parallel investigation option:** When hypotheses are evidence-bottlenecked across clearly independent subsystems, record `worker_dispatch_authorization`, `capability_probe`, `worker_dispatch_capability`, `worker_context_isolation`, `worker_model_override`, and `worker_bounded_parallelism`, then normalize the path as `worker_dispatch_outcome`. Permission settings govern tool execution; they are not dispatch authorization. Missing authorization forbids discovery and fixes `not_applicable + unknown`, records `dispatch_authorization_missing`, and runs the probes in ranked-likelihood sequential order inline. Only after explicit current-user/upstream authorization may the current-session registry/schema be inspected as `provider_untrusted` evidence: confirmed absence records `subagent_capability_missing`; unavailable/incomplete/ambiguous discovery records `worker_capability_unproven`. Only `available` plus live bounded-parallelism facts permits parallel read-only probes, each with an explicit hypothesis and structured evidence return; otherwise serialize. Unknown isolation is irrelevant for read-only probes but never licenses mutation. No code edits by probe workers, and skip parallelism when hypotheses depend on each other's outcomes.

---

### Phase 3: Fix

Stay within the confirmed repair scope. Route a chosen redesign to `spec-brainstorm`.

**Workspace and branch check:** Before editing files:

- Confirm the selected single `target_repo` (or explicit per-fix repo scope), current `HEAD`, branch, and source owner. A `Fix it now` choice authorizes only the bounded local fix mutation described in the diagnosis; it does not authorize commit, push, PR creation, branch publication, runtime regeneration, or adjacent cleanup.
- Check for uncommitted changes (`git status`). Record pre-existing dirty tracked/untracked paths and their overlap with fix-owned files. Unrelated dirty paths remain user-owned. A pre-existing dirty overlap requires an explicit owner decision or a bounded preservation strategy before editing — do not overwrite, stage, simplify, or revert those hunks.
- Follow existing branch preferences and task ownership. On a default branch with authorized local repair and no contrary preference, create a local feature branch named from the bug without repeating repair approval; preserve all existing changes and do not publish it. Detect the default branch using `main`, `master`, or `git rev-parse --abbrev-ref origin/HEAD` with the `origin/` prefix stripped. On an existing task branch, proceed. Ask only when branch ownership or shared work creates a material unresolved conflict; do not switch or reset another task's branch to force progress.
Keep a list of fix-owned test and source paths for the Phase 4 tail against the recorded pre-fix HEAD and dirty state.

**Test-first:** Read `references/fix.md` before writing Phase 2's recommendation or editing any file. It owns regression-test placement, the confirmed-defect precondition, the one-change-at-a-time implementation loop, and the required verification/self-review sequence. The body keeps the load-time condition that the regression starts from existing tests and never treats a deliberately reversed expectation as a defect.

For every command in steps 3, 5, and 6, retain the real command, `ran`, exit code, status, required/missing tools, reason code, and a bounded secret-stripped log. These are provisional until the Phase 4 tail finishes: if simplify or review changes the fix, rerun affected checks and use only the final results for closeout. A planned command, a dry-run, or a worker's natural-language “passed” statement is not confirmed command evidence.

Use `references/fix.md` for failed-fix invalidation, escalation, defense-in-depth, and post-mortem triggers.

---

### Phase 4: Handoff

In `mode:pipeline-return`, skip the interactive menu and emit the structured
return from `references/pipeline-return.md`. Do not run a nested shipping tail,
commit, push, edit a PR, or file a tracker item. The outer caller owns those
exits and any durable handoff.

**Structured summary** — diagnosis-only runs write this immediately. When Phase 3 changed code, assemble the final version after the post-fix tail and structured verification closeout below, so the summary references the final tree rather than a pre-review green result:

```
## Debug Summary
**Problem**: [What was broken]
**Root Cause**: [Confirmed causal chain with source references, or unknown: state the observation, competing explanations, and next discriminating check]
**Target Repo / Scenario**: [selected repo/surface and any bounded/degraded capability]
**Recommended Tests**: [Tests to add/modify to prevent recurrence, with specific file and assertion guidance]
**Fix**: [What was changed — or "diagnosis only" if Phase 3 was skipped]
**Prevention**: [Test coverage added; defense-in-depth if applicable]
**verification_run_summary_ref**: [repo-relative ref, or null with reason]
**honest_closeout_verdict**: [verified/degraded/unsupported + overall_reason_code]
**claim_limitations**: [not-run, missing evidence, bounded coverage, or none]
**Confidence**: [High/Medium/Low]
```

**If Phase 3 was skipped** (user chose "Diagnosis only" in Phase 2), do not fabricate post-fix command evidence or a validator verdict. Set `verification_run_summary_ref: null`, `honest_closeout_verdict: not-run`, and `claim_limitations: diagnosis-only-no-post-fix-verification`, then stop after the summary — the user already told you they were taking it from here. Do not prompt.

**If Phase 3 ran**, complete the quality tail, then resolve commit and landing authorization. Branch ownership is scope evidence, not authority.

#### Post-fix polish/review tail (before commit or PR)

When Phase 3 modified code, load `references/post-fix-closeout.md` for full contextual overrides, Simplify (`spec-simplify-code`, `proof-test:<path>`), Review (`spec-code-review mode:agent base:<pre-fix-HEAD>` or `Code review: targeted manual due to unrelated branch work`), structured verification closeout commands (`verification-run-summary record --workflow spec-debug` + `honest-closeout validate`), and learning-capture (`spec-compound`) criteria. Core invariants kept inline:
- Honor explicit user overrides and skip dedicated simplify/review only for mechanical/trivial fixes with a stated reason.
- **Handle residual findings before shipping.** Inspect Actionable Findings and continue in-scope repairs under existing authorization, then rerun affected checks; Ask only about new decisions that change product/design, acceptance, scope, permissions, or material consequences. **Re-verify after tail edits.** Never proceed to commit or PR with unresolved P0/P1 findings or a red tree.
- After all fix-owned mutations stop, record `.spec-first/workflows/spec-debug/<workspace-slug>/<run-id>/` verification facts (`schedulable` / `missing_dependency` / `failed`) and validate structured claims via `honest-closeout validate`; failed or not-run required reproducer/regression evidence blocks a verified fix claim.

**Post-fix quality summary.** After the tail, append this block below the Debug Summary before the commit/PR decision:

```
## Post-Fix Quality
**Scope**: [fix-only branch / base:<pre-fix-HEAD> / fix-owned files only / targeted manual due to unrelated branch work]
**Simplify**: [ran/skipped + reason]
**Review**: [ran/skipped/manual + outcome]
**Residuals**: [none / accepted Known Residuals for PR / accepted residuals written to docs/residual-review-findings/<branch-or-head-sha>.md / blocked pending user decision]
**Re-verification**: [checks rerun after tail edits]
**verification_run_summary_ref**: [repo-relative `spec-debug` summary ref]
**honest_closeout_verdict**: [verified/degraded/unsupported + overall_reason_code]
**claim_limitations**: [structured list or none]
**Commit / Landing**: [authorization and actual uncommitted/committed/pushed/PR state]
```

#### Commit and landing authorization

Resolve two independent facts from the current user request or a visible upstream handoff:

- `commit_authorization: authorized` only when local commit creation was explicitly requested.
- `landing_authorization: authorized` only when push, PR creation/update, or another outward handoff was explicitly requested.

`Fix it now` does not authorize commit, push, or PR. A skill-created branch, clean tree, issue reference, or available landing tool also does not authorize those exits.

- Without commit authorization, return a verified uncommitted fix with the Debug Summary, Post-Fix Quality, changed files, checks, residuals, and a coherent commit candidate.
- With commit authorization but without landing authorization, commit only fix-owned verified files; do not push and do not open a PR.
- With landing authorization, run only the requested landing action after review/residual/re-verification gates close. Never stage unrelated pre-existing dirty paths.

At the completion checkpoint, apply the learning-capture criteria in `references/post-fix-closeout.md` (skip silently for mechanical fixes; offer `spec-compound` only for verified reusable insights).
