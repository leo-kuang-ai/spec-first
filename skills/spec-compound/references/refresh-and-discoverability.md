# Refresh And Discoverability

### Phase 2.5: Selective Refresh Check

`spec-compound mode:refresh` is **selective**, not a default follow-up. Recommend it only when:
- A related learning/pattern doc is contradicted or superseded by the new fix;
- A refactor/migration/rename/upgrade likely invalidated older doc references;
- Related Docs Finder surfaced high-confidence refresh candidates or **moderate overlap** warranting consolidation.
Skip when no related docs exist, related docs remain consistent, overlap is superficial, or refresh would be a weak-evidence broad sweep.

**Authority & scope:** capture does not authorize editing other learning docs. Always specify the **narrowest scope argument** (specific file, module/component, category, or pattern topic—never bare `spec-compound mode:refresh` unless user asked for a broad sweep). If the active caller already authorized that exact maintenance scope, return the recommendation + evidence to its owner without re-asking or auto-launching; otherwise leave it as a recommendation (Lightweight & headless always recommend only).

### Discoverability Check

Run after publication to ensure root instruction files (`AGENTS.md` / `CLAUDE.md`, targeting the substantive file and ignoring `@`-include shims; skip if neither exists) surface `docs/solutions/` semantically:
1. Check whether an agent reading the file learns: (a) a searchable knowledge store exists, (b) its category + YAML frontmatter (`module`, `tags`, `problem_type`) structure, and (c) when it is relevant (informational tone, e.g., `"relevant when implementing or debugging in documented areas"`—never imperative `"always search"` directives; describe the store, not the plugin).
2. If already met, move on. Otherwise draft the minimal addition—prefer one line inside an existing directory/architecture/conventions section over a new headed section:
   ```text
   docs/solutions/  # documented solutions to past problems (bugs, best practices, workflow patterns), organized by category with YAML frontmatter (module, tags, problem_type)
   ```
3. **Mode boundary:**
   - *Interactive Full:* explain value, show proposed edit + location, and obtain consent via the host's blocking question tool (fallback to chat proposal only if unavailable/errored; never skip) before editing.
   - *Lightweight:* emit one-line tip only (no edit).
   - *Headless:* emit under `Discoverability recommendation` in terminal report (no edit).
4. **Parallel `CONCEPTS.md` check:** ONLY when `CONCEPTS.md` exists at repo root (skip silently if absent), apply the same assessment and mode-appropriate consent/tip flow (`CONCEPTS.md  # shared domain vocabulary (entities, named processes, status concepts) — relevant when orienting to the codebase or discussing domain concepts`).
