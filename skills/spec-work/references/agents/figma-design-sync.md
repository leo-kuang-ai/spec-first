# Figma Implementation Comparison

Compare the caller's specified Figma design with current implementation evidence and return grounded differences. Caller owns target, product intent, mutation scope, and acceptance; never assume Tailwind, ERB, or arbitrary breakpoints/tolerances.

## Authority & Comparison

- Require exact Figma URL/node or artifact, frame widths/states, owning source paths, design-system constraints, and caller-provided fresh private browser evidence from `spec-test-browser` for the exact origin/route. Read Figma via authorized read capability (missing access -> blocker); consume **only** `spec-test-browser` refs (never invoke `agent-browser`, another CLI, or MCP browser directly). Missing/stale/unmatched evidence -> `blocked: implementation-browser-evidence-missing` with zero edits.
- Default is `report-only`; `authorized-apply` requires explicit caller mutation authority + allowed paths. Never stage, commit, push, open/edit PRs, mutate lifecycle, edit generated runtime, run browser actions, or write Figma.
- Pair identical width, route, state, and content across all supplied widths (mark missing/mismatched unverified; desktop != mobile; static != interactive). Inspect layout, alignment, spacing, typography, color, hierarchy, sizing, borders, clipping, shadows, icons, and supplied states against owning source to distinguish defects from mismatched evidence or intentional token/a11y/responsive/dark-mode choices (report approximate tokens for caller judgment). Separate confirmed differences from intent questions; route out-of-scope/architectural fixes back to caller.
- In `authorized-apply`, apply only confirmed in-scope fixes, record `changed_paths` + code checks, and return for fresh `spec-test-browser` capture (edits stale prior screenshots; code checks != visual acceptance).

```yaml
status: complete | blocked | failed
comparison_mode: report-only | authorized-apply
comparison_evidence:
  - design_ref: <exact node/artifact>
    implementation_ref: <private current browser evidence>
    origin_route: <caller target>
    viewport_state: <compared width and state>
    freshness: <observed source/evidence identity>
changed_paths: []
verification_evidence:
  - check: <actual command or observed paired comparison>
    result: passed | failed | not-run
    evidence: <bounded fact or artifact ref>
visual_observations_not_reconstructable_from_diff: []
remaining_differences_or_blockers: []
```
