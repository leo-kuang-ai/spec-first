# Dogfood Phases

Read before Phase 0. Entry owns authority; this file owns execution. Checkpoints live in `docs/dogfood-reports/<YYYY-MM-DD>-<branch-slug>-dogfood.md` (`references/dogfood-report-template.md`, instantiated at end of Phase 2 and updated after every scenario/fix; `<branch-slug>` lowercases branch and collapses non-alphanumerics to `-`).

## Phase 0–1: Target, Isolation, Resume & Diff Grounding

- **Target & trunk check:** Preserve PR numbers verbatim (even if head is named `main`). Reject bare branch/blank runs targeting trunk. Under explicit `branch_mutation_authorization`, call `spec-worktree` existing-ref mode (`isolate pr:<num>` or `isolate <branch>`, honoring `already_checked_out`) or authorized checkout; missing authority stops as `branch_mutation_authorization_missing`. Blank current-branch targets test in place.
- **Resume:** Check matching report on disk; re-verify repo/base/head, dirty files, and served build before reusing `Pass`/`Fixed` rows (`Skipped` is never a pass; stale builds require retest; `Blocked (...)` stays human-gated, never auto-queued).
- **Diff & personas:** For PRs use `gh pr view <num> --json baseRefName,baseRefOid,headRefOid`; for branch/blank resolve trunk (`origin/HEAD` -> `gh repo view` -> `main`/`master`, preferring `origin/<cand>` over unqualified remote names). Ground 1–3 personas (`STRATEGY.md` -> `PRODUCT.md` -> `VISION.md` -> `docs/personas/`, or state inferred) plus applicable acceptance criteria (`honored | contradicted | not-exercised`).

## Phase 2–4: Flows, Matrix, Server & Browser Owner Execution

1. Draw end-to-end Mermaid `flowchart` journeys (entry, actions, error/empty/auth branches, side effects, click-through destinations), then derive matrix rows (`references/test-matrix-taxonomy.md`) into the host task list and report checkpoint.
2. **Server (Phase 3):** Port priority `--port` -> context instructions -> `package.json` dev -> `.env*` `PORT=` -> `3000`. Reuse existing listener ONLY when process/cwd/checkout evidence matches; otherwise launch dev server in background until accepting connections and freeze exact credential-free loopback `target-origin:http://127.0.0.1:<port>`.
3. **Run scenarios serially (Phase 4):** Invoke `spec-test-browser` with `mode:pipeline`, PR/branch selector, and `target-origin:<origin>` (routes + safe synthetic interactions only; respect owner `not_run`/`not_supported`/cleanup failures without fallback). Judge functional correctness + persona **paper cuts**; record observation (`Not run | Partial | Fail | Pass`) before status (`Pending | Pass | Fixed | Skipped | Blocked (...)`). External OAuth/email/payment/SMS legs block as `Blocked (needs human verify)` while continuing independent rows.

## Phase 5–6: Bounded Fix Loop, Suite & Report

- **Size & conflict check:** Only fix small, unambiguous, low-risk bugs under `local_fix_authorization: authorized` (`fix_authorization_missing` -> `Blocked (fix authorization)`). Escalate large/architectural/UX/stale-criterion conflicts to `Decisions for a Human` (`Blocked (human decision)`).
- **Per-fix cycle:** Diagnose (`spec-debug` if needed) -> fix -> add real red-to-green regression test (or document browser-replay justification for pure visual/copy edits) -> commit cleanly via `spec-git-landing` (`mode:commit-only`) ONLY if `commit_authorization: authorized` (else `uncommitted`) -> re-verify affected browser scenarios -> optionally pass novel learnings to `spec-compound`.
- **Automated suite & finalize:** Run project automated test suite once on final branch state (never skip or chase unrelated pre-existing suite failures outside scope — report honest readiness verdict) and finalize every template section in `docs/dogfood-reports/`. Never push or open a PR without `landing_authorization: authorized`.
