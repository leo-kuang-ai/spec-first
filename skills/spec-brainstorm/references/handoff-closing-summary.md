# Handoff Closing Summary (On-Demand)

Load this file from `references/handoff.md` only when this run of `spec-brainstorm` is ending or pausing (the user indicates they are finished or pauses with blockers), not when returning to the Phase 4 options.

## 4.3 Closing Summary

In both templates below, substitute `<absolute path to unified plan>` with the actual file path written this run — `.md` for `OUTPUT_FORMAT=md`, `.html` for `OUTPUT_FORMAT=html`. Do not emit a hardcoded `.md` path when the artifact is HTML, or the closing summary will point users at a file that was never written.

When complete and ready for planning, display:

```text
Requirements are ready for planning. This handoff does not authorize implementation.

Plan artifact: <absolute path to unified plan>  # omit line if no artifact was created

Key decisions:
- [Decision 1]
- [Decision 2]

Recommended next step: `spec-plan <actual artifact path or concise confirmed scope>`
```

If the user pauses with `Resolve Before Planning` still populated, display:

```text
Brainstorm paused.

Plan artifact: <absolute path to unified plan>  # omit line if no artifact was created

Planning is blocked by:
- [Blocking question 1]
- [Blocking question 2]

Resume with `spec-brainstorm` when ready to resolve these before planning.
```
