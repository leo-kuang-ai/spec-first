# Ideation Sections

Format-independent section contract loaded at Phase 4.1 alongside `references/markdown-rendering.md` or `references/html-rendering.md`.

## Content Structure & Invariants

- **Lead (immediately below title, before Grounding Context):** short lead naming the leading candidate, why it ranks first, and its largest tradeoff (ranking is not approval; if zero survived, explain why; no extra heading/metadata).
- **Metadata:** `date` (`YYYY-MM-DD`), `topic` (kebab-case), optional `focus`, `mode` (`repo-grounded` | `elsewhere-software` | `elsewhere-non-software`). Markdown uses YAML frontmatter; HTML renders visible header text (no hidden duplicate). **No `status` field** (neither doc-level nor per-idea) and **no process exhaust** (no "captured at Phase X", next-step skill pointers, or italic provenance lines — HTML keeps only its single visible composition footer).
- **Grounding Context:** Phase 1 summary ("Codebase Context" in repo mode, "Topic Context" in elsewhere mode).
- **Topic Axes (conditional):** 3–5 axes (one/line) or single `Decomposition skipped — ...` line; omit if N/A.
- **Ranked Ideas:** keep idea cards **expanded** (never hide behind default-closed `<details>`); add a within-section jump-list of ranked titles at the top of long HTML sections. Fields per idea: `title`, `description`, `axis` (omit when skipped), `basis` (`direct:` / `external:` / `reasoned:`), `rationale`, `downsides`, `confidence` (`0–100%`), `complexity` (`Low`/`Medium`/`High`). For optional per-survivor illustrative visuals, load `references/ideation-visual-guidance.md`.
- **Rejection Summary:** table `# | Idea | Reason Rejected` (append zero-survivor axes as explicit rows: `| - | axis: <name> | recovery skipped (cap reached) — no survivors on this axis |`).

## Markdown Skeleton

```markdown
---
date: YYYY-MM-DD
topic: <kebab-case-topic>
focus: <optional focus hint>
mode: <repo-grounded | elsewhere-software | elsewhere-non-software>
---
# Ideation: <Title>
[Leading candidate, why first, main tradeoff — or why none survived.]
## Grounding Context
...
## Topic Axes
...
## Ranked Ideas
### 1. <Idea Title>
**Description:** ... | **Axis:** ... | **Basis:** ... | **Rationale:** ... | **Downsides:** ... | **Confidence:** ... | **Complexity:** ...
## Rejection Summary
| # | Idea | Reason Rejected |
|---|------|-----------------|
```
