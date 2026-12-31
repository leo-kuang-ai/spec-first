# Discoverability Check

Before finalizing the report, check whether root project instructions (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, or equivalent — ignore include-only shims and generated managed blocks) help agents find and use `docs/solutions/` (and `CONCEPTS.md` if present at repo root).

## Assessment Criteria

Confirm semantically whether a reader learns:
1. `docs/solutions/` exists as a searchable institutional knowledge store
2. How to search it (categories + YAML frontmatter fields `module`, `tags`, `problem_type`)
3. When to consult it (informational framing — e.g., relevant before debugging/implementing in documented areas, avoiding rigid imperative commands)

## Mode Handling

- **If already satisfied:** Take no action.
- **If missing (`CONCEPTS.md` missing on disk -> skip step silently):** Draft the smallest natural single-line directory note or compact headed section matching repo tone. If the target is a generated managed block, recommend its owning source/generator instead of hand-editing generated output.
- **Interactive:** Explain why it helps, show the exact proposed diff, and ask consent via the host's blocking question tool (fallback to numbered text only if unavailable/errors) before editing.
- **Headless (`mode:non-interactive`):** Do not edit project instruction files; emit under `Discoverability recommendation`.
- **Commit alignment:** Keep any consented discoverability edit under the same `refresh-commit.md` authority facts (never push without `landing_authorization: authorized`).
