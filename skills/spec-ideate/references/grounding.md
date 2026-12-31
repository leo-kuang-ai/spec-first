# Ideation Grounding (Phase 1)

Apply `SKILL.md` Dispatch Authorization Boundary & Model Tiers plus `references/scope-gates.md` mode/scaling state. At authorized dispatch boundaries, fix a pre-launch arg rejection once without changing scope; keep capacity-limited work queued until a slot frees (repeated zero capacity / other launch failure falls back inline preserving every required lens; always collect launched outcomes before retrying).

Before either grounding batch, classify every named file as **directive** (constraints -> `User-named references`) or **evidence** (research artifacts -> `references/user-research-artifacts.md`, never `<constraints>`). When Surprise-me, Elsewhere, authorized Web Research, user-supplied research artifacts, or opt-in Slack apply, load `references/elsewhere-and-optional-grounding.md` before dispatch (web research also loads `references/web-research-cache.md`).

## Run-Local Private Scratch & Orientation

Generate one 8-hex `<run-id>` and one owner-only run-local `<scratch-dir>` (reused for V15 cache and V17 checkpoints; never shared or reused across invocations; recheck non-symlink before writes; durable repo checkpoints live under `.spec-first/workflows/spec-ideate/`; scratch is never the sole deliverable):

```bash
umask 077
SCRATCH_DIR="$(mktemp -d "${TMPDIR:-/tmp}/spec-first-ideate.XXXXXX")"
[ -d "$SCRATCH_DIR" ] && [ ! -L "$SCRATCH_DIR" ] || { echo 'private scratch creation failed' >&2; exit 1; }
chmod 700 "$SCRATCH_DIR"
echo "$SCRATCH_DIR"
```

Resolve current-tree orientation first (stack, top-level layout, conventions, root instruction files, git identity/dirty state; never reuse across runs/branches/worktrees; disclose unreadable sources). Adapt only this run's grounding dossier and idea artifact as `context_facts_adapter/v1` (`owner: spec-ideate`, `source_identity`, `source_refs`, `freshness`, `artifact_type`, `limitations`). Run grounding roles in bounded parallel foreground when authorized, else serially inline; await all roles before consolidation.

## Repo Mode Grounding Legs

1. **Quick context scan (extraction tier):** pass current-tree orientation + focus hint + evidence-file exclusion list so the scan reads root instruction files (`AGENTS.md`/`CLAUDE.md`/host equivalent), `README.md`, `STRATEGY.md` (legacy `PRODUCT.md`/`VISION.md` only if `STRATEGY.md` absent/incomplete — preserve approach & active tracks verbatim), and top-level layout via native file-search/glob tools. Fully read focus-named directive root `*.md` files into `User-named references`; give other root `*.md` and research-artifact files one-line gists under `Additional context`. Keep shallow (< 40 lines unless directive refs are substantive; no deep code search or issue analysis).
2. **Learnings search:** read `references/agents/learnings-researcher.md` and run with ideation focus (repo & elsewhere-software; skipped by default in elsewhere-non-software; skip cleanly if `docs/solutions/` is absent/empty).
3. **Web research (opt-in):** run ONLY when `external_research_authorization: authorized` (`references/elsewhere-and-optional-grounding.md` + `references/web-research-cache.md`).
4. **Issue intelligence (conditional, repo mode):** ONLY when Phase 0.2 flagged tracker intent AND `external_research_authorization: authorized`, read `references/issue-intelligence.md` (`SCAN` alongside grounding -> check >= 5 eligible -> resolve scope -> `CLUSTER` reusing `issue-scan.json`; without authority record `external_research_authorization_missing`).

## Consolidated Grounding Summary & Failure Handling

Consolidate into a compact summary omitting empty sections (Phase 1.5 appends `Topic axes`): **Codebase context** (or **Topic context** in elsewhere), **User-named references** (directive constraints), **Additional context** (background gists), **Past learnings**, **Issue intelligence** (themes + coverage accounting/lower bounds), **External context** (note V15 reuse), **User-supplied research** (dossier gists/paths or small inline items, distinct from external), **Slack context**.

Grounding failures follow warn-and-proceed (log reason, disclose thin/unexamined context, continue with available grounding). Provider summaries and gists are navigation — verify load-bearing bases in cited source before promoting survivors.
