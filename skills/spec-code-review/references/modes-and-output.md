# Arguments, Modes, And Output

Read before any scope tool call. This file owns argument conflicts, read-only and dispatch authorization, quick-review routing, and output modes. Completion artifacts belong to `references/finish-review.md`.

## Argument Parsing

Parse the invocation arguments supplied by the current host for optional tokens. Strip only recognized tokens while preserving quoted paths, Windows drive paths, URLs, and the order of the remainder before interpreting it as a PR number, GitHub URL, or branch name.

| Token | Example | Effect |
|-------|---------|--------|
| `mode:agent` | `mode:agent` | Return JSON. Caller owns any apply. Same scope, selection and merge rules. |
| `mode:headless` | `mode:headless` | Deprecated alias for `mode:agent` (not a conflict when paired with `mode:agent`) |
| `mode:report-only` / `mode:autofix` | `mode:report-only` | Deprecated — ignored before conflict checks; never grants mutation authority |
| `target:index` | `target:index` | Local staged report against HEAD or `base:`. Reject remote or task selectors. Continue read-only even if asked to fix. |
| `base:<sha-or-ref>` | `base:abc1234` or `base:origin/main` | Diff base on the **current checkout** (explicit; skips auto base detection) |
| `plan:<path>` | `plan:docs/plans/2026-03-25-001-feat-foo-plan.md` | Plan file for requirements verification (explicit). Supports markdown and HTML unified plans. |
| `task-pack:<path>` | `task-pack:docs/tasks/example-tasks.md` | Local task-pack source for a bounded task review. Requires `task:`, `task-context:`, `mode:agent`, and `base:`. |
| `task:<task_id>` | `task:T003` | Task Card ID to review from the paired task pack. |
| `task-context:<path>` | `task-context:<run-local-json>` | Caller-captured `spec-code-review-task-context/v1` facts for digest, pre-task state, and task delta attribution. |
| `depth:full` | `depth:full` | For explicit deep review run all base roles after admission, even on small diffs. Conditional triggers still apply. |
| `depth:auto` | `depth:auto` | **Default** — self-right-size via Stage 3c (lite roster for trivial, low-risk, code-only diffs; full roster otherwise). |
| `grouping:auto` | `grouping:auto` | **Default** — build thematic triage groups when findings span distinct concerns |
| `grouping:off` | `grouping:off` | Suppress triage groups: no Triage Groups section, empty `triage_groups` in JSON |
| `grouping:always` | `grouping:always` | Always build triage groups, even for small reviews |

Grouping affects presentation only. Path-valued tokens split only at their first `:` and preserve host-quoted paths, Windows drive letters, and POSIX paths verbatim.

**Conflicting arguments:** Stop before dispatch with a one-line failure reason (in `mode:agent`, `{"status":"failed","reason":"..."}`) when:
- Incompatible scope selectors combine (e.g. `base:` with a PR/branch, or `target:index` with remote/task selectors)
- Distinct `mode:` tokens conflict (excluding `mode:agent`/`mode:headless`), a `mode:` value is unsupported, or `base:`/`plan:`/`depth:`/`grouping:` values conflict or are unsupported
- `task-pack:`, `task:`, and `task-context:` do not appear together exactly once, or appear without `mode:agent` + `base:`, or combine with remote selectors

### Phase 0a: Freeze effective mode before any tool call

Before any repository command set:

```yaml
effective_mode: default | agent
source_mutation_gate: open | closed
artifact_write_gate: review-artifacts-only
```

For remote-only and index targets keep source mutation closed. When `mode:agent` or its `mode:headless` alias is present, set `effective_mode: agent`, `mutation_policy: report-only`, and `source_mutation_gate: closed`. In this mode, adjacent fix/apply wording is intent data, not mutation authority. Do not call project-writing tools, `apply_patch`, edit/write APIs, `git apply`, `git restore`, `git checkout`, formatters with write flags, or any command that can rewrite reviewed source. The only permitted writes are run-scoped review artifacts and deterministic evidence under the exact artifact roots owned below.

Before inspection allocate one run ID and private `REVIEW_ARTIFACT_DIR` under native temporary storage or a writable host run directory. Propagate its canonical absolute path verbatim.

If no writable artifact directory can be created, continue report-only with the complete in-band reviewer/merge JSON when available, set `artifact_path: null`, `artifact_write_status: unavailable`, and record limitation `review-artifact-write-unavailable`. Do not re-run reviewers merely to recover an artifact. A task review with complete in-band coverage may still report findings, but any durable handoff must first materialize a sanitized repo-local copy or carry a structured summary with the limitation.

### Phase 0: Resolve mutation, commit, and dispatch policy

Before scope detection, derive three independent run-local facts from the current user request and any visible upstream handoff:

```yaml
mutation_policy: report-only | apply-fixes
commit_authorization: authorized | missing
worker_dispatch_authorization: authorized | missing
capability_probe: not_applicable | attempted | unavailable
worker_dispatch_capability: available | missing | unknown
worker_context_isolation: isolated | inherited | unknown
worker_model_override: supported | unsupported | unknown
worker_bounded_parallelism: supported | unsupported | unknown
```

- Default to `mutation_policy: report-only`, always for staged review.
- Under `report-only`, preserve the checkout, index and reviewed bytes. Even a P0, apparent accidental change or failing test grants no authority to fix, revert, stage or format source.
- Require explicit user or upstream review-and-fix authority for `mutation_policy: apply-fixes` in eligible default local scope.
- `apply-fixes` authorizes only bounded local review-owned edits. It does not authorize commit, push, PR creation/update, tickets, or unrelated cleanup.
- Set `commit_authorization: authorized` only when commit creation is separately explicit. Without commit authorization, return a verified uncommitted review-fix set.
- Set `worker_dispatch_authorization: authorized` only when the current user/upstream explicitly requests subagents, personas, delegated reviewers, multi-agent review, or parallel review. A review invocation, task context, plan, available primitive, or permission setting is not dispatch authorization. Missing authorization forbids schema discovery and fixes `capability_probe: not_applicable` + `worker_dispatch_capability: unknown`. Only after authorization may the current-session registry/schema be consumed as `provider_untrusted` evidence; confirmed absence records `subagent_capability_missing`, while unavailable/incomplete/ambiguous discovery records `worker_capability_unproven`. Normalize every path as `worker_dispatch_outcome`; use only live facts for isolation, model override, parallelism, permission, capacity, output, and mutation claims.

If review repo scope is ambiguous in a parent multi-repo workspace, stop before local diff claims or apply and return a failure reason naming the required selected child repo/current checkout; do not open a blocking prompt. Read-only PR-remote scope may proceed from explicit PR metadata without choosing a sibling checkout. Generated runtime mirrors remain out of source-fix scope.

## Output format

| Invocation | Deliverable |
|------------|-------------|
| **Default** | Markdown report (pipe-delimited finding tables where useful) + Actionable Findings summary; optional Applied section only for explicit `mutation_policy: apply-fixes` |
| **`mode:agent`** | One bare JSON object per `references/agent-output.md` and the matching artifact when writable |

## Quick review

Offer a built-in quick path only for an explicit quick/light request in default report-only mode after resolving conflicts. Forward exact target, base, plan, permissions, required checks, and output via supported host parameters, keep the local scope guard, require a terminal result, and disclose actual coverage (never claim independent or merge-ready coverage from an unverified shortcut). Fall back to the full workflow if the host cannot preserve equivalence or for task, full-depth, agent, or repair requests; quick wording and `mode:agent` grant no dispatch authority. Announce the actual path only in default mode.
