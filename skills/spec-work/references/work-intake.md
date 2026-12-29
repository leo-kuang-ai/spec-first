# Work Intake

Read before bare-prompt discovery or bounded plan reading; if unavailable, stop before deriving tasks. (`references/work-intake-and-task-pack.md` owns task packs.)

## A. Bare Prompt Discovery & Routing

0. **Open-ended symptom check:** Symptom reports with no error text, stack, failing test, or concrete repro ("it feels off", "something is wrong, fix it") route to `spec-debug` — never diagnose/fix inside `spec-work`.
1. **Scan area:** Find target files, matching tests (imports/refs/names), and local conventions. For behavior-bearing work, check repo instructions, nearby product contracts/vocabulary/decisions, and narrow `docs/solutions/` hits (advisory until source-verified); record permission, state-transition, exception, and non-goal rules with exact source path/section (or record coverage limits — never invent rules or demand a PRD). Skip rule scan for mechanical edits.
2. **Route by complexity:**
   - **Trivial** (1–2 files, no behavioral change): Phase 1 Step 2 boundary -> implement directly (no task list; still read `implementation-loop.md`, apply Test Discovery if touching behavior code).
   - **Small / Medium** (`< ~10` files, clear scope): Build task list -> Phase 1 Step 2.
   - **Large** (`10+` files, cross-cutting, architecture, auth/payments/migrations): Unless `spec-plan` already sized it this session, suggest `spec-brainstorm`/`spec-plan` and honor choice; if proceeding, build task list and ask user directly on user-weighable decisions before writing.

## B. Bounded Plan Reading _(skip for bare prompts)_

- **Validated task pack:** Read resolved `source_plan` as below; derive tasks solely from `Task Pack Contract` / `execution_waves` (`references/work-intake-and-task-pack.md`).
- **Unified plan:** Short plans may be read whole. Long implementation-ready plans: build a section map first (Markdown `rg -n '^#{1,3} ' <plan>`; HTML `<h1>`–`<h3>` + anchor IDs — match stable section/`### U<N>.` names). Read metadata, `Goal Capsule`, `Verification Contract`, `Definition of Done`, `Implementation Units` headings, plan-wide `Scope Boundaries`/non-goals, and applicable permission/state-transition/exception invariants before the active U-ID. Load cited R/F/AE/KTD excerpts, governing Key Decisions (`Governs R`), and relevant `session-settled:` annotations/rejected alternatives (prior decisions never grant new auth or suppress defect evidence). Keep unreconciled global constraints open.
- **Legacy plan:** Read fully (`.md` and `.html` share section/ID semantics).
- **Inputs & optional pack:** Primary sources: `Implementation Units`/`Work Breakdown`, `Requirements` (or `Requirements Trace`), `Files`, `Test Scenarios`, `Verification`, `Execution note` (natural-language intent), `Deferred to Implementation`/`Implementation-Time Unknowns`, `Scope Boundaries`, linked refs. Honor explicit user TDD/characterization/verification requests. Suggest `spec-plan mode:tasks` at most once for complex direct plans (never auto-compile or block).
- **Clarify & immutability:** Resolve from source/plan/chat first; ask only material ambiguities affecting goal/acceptance/scope/side effects (explicit answers take effect immediately unless introducing a new conflict/side effect). Never edit plan body or legacy `- [ ]`/`- [x]` marks; only standalone shipping may run `plan-status complete` (`references/shipping-workflow.md`).
