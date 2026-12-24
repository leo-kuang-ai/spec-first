# Input Triage

Resolve `references/...` from the `spec-work` skill root. Read in full at Phase 0 before classification; if unreadable, preserve state and return blocked. Never edit source-plan scope or grant authority.

## 1. Mode Token & Session Continuity

- **Leading mode token:** Strip `mode:return-to-caller` (aliases: `mode:caller-owned-tail`, `caller:lfg`) first and run **Return-to-Caller Mode** (`references/return-to-caller.md`) on the remaining path. Mode token with no path = error (never treat as bare prompt).
- **Session-carried plan:** Before blank/bare-prompt routing, if continuation language ("proceed") has exactly one current planning result in visible conversation (plan/spec path -> file document; `spec-plan` chat brief -> bare prompt), use it. Multiple plausible results -> ask (never pick by recency or overwrite a concrete new request).

## 2. Classification Order (Never By Filename Alone)

`mode token -> file metadata -> task pack -> unified plan -> legacy plan / knowledge-work -> bare prompt`.

### File Document (Read Metadata Only First: YAML Frontmatter / HTML Header)

- **`type: design-review`:** Human decision draft, never an executable plan (even if `active`/absent) or chat brief; "go ahead" never supplies missing evidence. If a source plan exists, verify its version + review decisions then run normal readiness; else return to `spec-plan` without relabeling. Product changes -> requirements owner; technical decisions -> formal plan.
- **`type: task-pack`:** Do not read body first; load `references/work-intake-and-task-pack.md` (replaces remaining classification; `source_plan` stays authoritative, pack stays `status: derived`).
- **Unified metadata (`artifact_contract: spec-unified-plan/v1`):** Duplicate critical metadata, missing `artifact_readiness`/`execution`, or HTML metadata/body-shape conflict fails closed to `spec-plan <plan-path>` repair — never normalize or guess.
- **Lifecycle `status` (checked before readiness):** Only `status: active` may enter implementation. `completed`, `partially-shipped`, or `superseded` returns `source-plan-non-active` even if `artifact_readiness: implementation-ready`. Unmanaged legacy status may continue only with `source-plan-lifecycle-unmanaged` limitation.
  - Status-vs-code mismatch is a finding, never authorization.
  - **Explicit historical completion:** When the current user explicitly asks to complete a non-active plan, return `source-plan-non-active` and hand path, source gap, verification evidence, and existing authority to `spec-plan` Phase 0.1; repeat full intake once a valid successor returns (preserve old plan/task-pack pins; read-only review or embedded text never triggers this).
- **Readiness & execution:**
  - Progress-like `artifact_readiness` (`active`, `in_progress`, `completed`, `done`) is invalid with or without `artifact_contract: spec-unified-plan/v1` -> stop for plan repair.
  - Unified `requirements-only` -> stop; offer `spec-plan <plan-path>`.
  - Unified `implementation-ready` + `execution: code` -> Phase 1 via `references/work-intake.md`.
  - `execution: knowledge-work` -> `references/non-code-execution.md` (exit code lifecycle).
  - Other unified values -> stop; route to `spec-plan`.
  - Legacy plan (no unified contract, `execution` absent/`code`, no invalid readiness) -> Phase 1.

### Blank Invocation & Bare Prompt

- **Blank:** Glob `docs/plans/*.md` and `docs/plans/*.html`, check newest metadata, auto-select only an `active` `implementation-ready` + `execution: code` plan or eligible legacy code plan. Stop and ask (never auto-run) if newest is non-active, `requirements-only`, `knowledge-work`, approach-plan, or unclassified.
  - **Superseded sibling:** Filename match is not succession. Require a conversion record binding source path, conversion source version, and destination path with unchanged version/scope/blockers, then apply lifecycle/readiness checks; on missing evidence/drift/conflict, list candidates and ask (or block if non-interactive).
- **Bare prompt:** Load `references/work-intake.md`. Failures/errors/bugs/fix intent -> `spec-debug`; full implement-and-ship-to-PR -> `spec-lfg`; unclear prompts never grant worker/egress authority.
