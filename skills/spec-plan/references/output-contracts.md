# Planning Output Contracts

Load when `SKILL.md` selects **Direct** or **Chat brief** (if uncertain, fall back to **Durable**). Owns low-risk solo chat-tier classification only — never product decisions, implementation, mutation, or execution authorization.

- **Direct:** One-pass conclusion, 0 user decisions, 0 risk surfaces (state what changes, where, and how to verify during implementation).
- **Chat brief:** `<=1` decision, 0 risk surfaces (state summary + rationale, unit with files/test expectations, and a decision line only when finalized).
- **Durable (required):** Ambiguity, multi-pass verification, user-requested plan/file, pipeline/headless, existing-plan resume, or auth/payments/migrations/external contracts.

## Execution Boundary & Saving Chat Tiers

Both chat tiers dispatch no subagents, run no confidence/doc review, write no `docs/plans/` file unless requested, and **never execute code** (Direct verifies only existing planning facts — no `src/` edits, service starts, or implementation tests). Even when the user authorizes `"plan then execute"`, code execution requires actually invoking canonical `spec-work` (installed package or user-confirmed canonical source — never substituting another host's `.agents/skills/` mirror) or returning to an already-running executing caller; if unavailable, deliver the plan with explicit handover blocker and recovery path without editing code.

**Saving a chat-tier result:** Asking for another format or full durable-plan floor re-enters Durable. Otherwise write plain Markdown under `docs/plans/` using standard plan naming with exclusive creation (retry smallest numeric suffix on collision) and frontmatter `title`, `type`, `date`, `execution: code` (for code) — **never** set `artifact_contract` or `artifact_readiness` (`spec-work` reads it as a legacy plan).
