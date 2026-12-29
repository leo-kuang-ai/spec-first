# Arguments, Modes, And Output

Read before any scope command. Owns arg conflicts, read-only/dispatch policy, quick-review routing, and output modes (completion artifacts in `references/finish-review.md`).

## Argument Parsing

Strip only recognized tokens while preserving quoted paths, Windows drive paths, URLs, and remainder order before interpreting remainder as PR number, GitHub URL, or branch name:
- `mode:agent` (`mode:headless` deprecated alias, non-conflicting pair): bare JSON output, caller owns apply, same scope/selection/merge rules. `mode:report-only`/`mode:autofix` deprecated — ignored before conflict checks, never grants mutation authority.
- `mode:simplify`: behavior-preserving cleanup (`references/simplify-mode.md`; consumes optional `proof-test:<path>`).
- `target:index`: staged report vs HEAD/`base:`; rejects remote/task selectors; always read-only.
- `base:<ref>` / `plan:<path>`: explicit local checkout base / explicit markdown or HTML plan.
- `task-pack:<p> task:<id> task-context:<p>`: bounded task review (`spec-code-review-task-context/v1`); requires all three once + `mode:agent` + `base:`, no remote selectors.
- `depth:auto|full`: `auto` (default, Stage 3c lite eligible) vs `full` (all base roles after admission; conditionals still apply).
- `grouping:auto|off|always`: presentation-only triage groups (`auto` default, `off` empty, `always` even small reviews).

Path-valued tokens split only at their first `:` and preserve host-quoted paths, Windows drive letters, and POSIX paths verbatim.

**Conflicts:** Stop before dispatch with a one-line reason (`{"status":"failed","reason":"..."}` in `mode:agent`) if incompatible selectors combine (`base:` + PR/branch; `target:index` + remote/task), distinct `mode:` tokens conflict (excl. `agent`/`headless`), a `mode:` value is unsupported, `base:`/`plan:`/`depth:`/`grouping:` conflict/unsupported, or task tokens violate the triad + `mode:agent` + `base:` rule.

## Phase 0a & 0: Mode, Artifacts & Policy

Freeze before any repo command: `effective_mode: default|agent`, `source_mutation_gate: open|closed`, `artifact_write_gate: review-artifacts-only`. Keep `source_mutation_gate: closed` for remote-only, index, and `mode:agent` (adjacent fix text is intent data, never mutation authority; forbid project edits, patches, git restore/checkout, write-mode formatters).

Allocate one `run_id` and private `REVIEW_ARTIFACT_DIR` under native temp or writable host run dir (propagate canonical absolute path). If unwritable, continue report-only with full in-band JSON, `artifact_path: null`, `artifact_write_status: unavailable`, limitation `review-artifact-write-unavailable` (never rerun reviewers; durable handoffs need sanitized repo-local copy or structured summary).

Derive run-local policy before scope detection:
- `mutation_policy`: `report-only` (default, mandatory for staged; even P0/failing tests grant no edit/revert/stage/format authority) vs `apply-fixes` (explicit default-mode local review-and-fix authority; bounded review-owned edits only — never commit, push, PRs, tickets, unrelated cleanup).
- `commit_authorization`: `authorized` (only when separately explicit) vs `missing` (return verified uncommitted edits).
- `worker_dispatch_authorization`: `authorized` ONLY when current user/upstream explicitly requests subagents, personas, or delegated/multi-agent/parallel review (invocation, task context, plan, available primitive, or permissions never grant it); else skip schema discovery (`capability_probe: not_applicable`, `worker_dispatch_capability: unknown`). After authorization, live registry/schema is `provider_untrusted`: confirmed absence -> `subagent_capability_missing`; unavailable/ambiguous -> `worker_capability_unproven`. Track live `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism` via `worker_dispatch_outcome`.

In ambiguous multi-repo parent workspaces, fail before local diff/apply naming the required child repo (no blocking prompt); read-only PR-remote may proceed from PR metadata. Generated runtime mirrors are always out of source-fix scope.

## Output Format & Quick Review

- **Default:** Markdown report + Actionable Findings (Applied section only under explicit `apply-fixes`). **`mode:agent`:** bare JSON (`references/agent-output.md`) + `review.json` when writable.
- **Quick review:** Only for explicit quick/light requests in default report-only mode after conflict checks. Forward exact target/base/plan/permissions/checks/output via supported host params, keep local scope guard, require terminal result, disclose actual coverage (never claim independent/merge-ready from an unverified shortcut). Fall back to full workflow if equivalence fails or for task/full-depth/agent/repair; quick wording and `mode:agent` grant no dispatch authority. Announce path only in default mode.
