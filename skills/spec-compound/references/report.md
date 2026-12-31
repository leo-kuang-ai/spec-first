# Completion Report

Report only observed results. Emit `Documentation complete` ONLY after every intended publication succeeds. On `skip`, emit `Documentation skipped` with the reason. On partial publication failure, report exact written and failed targets as incomplete (never emit `Documentation complete`). Always include vocabulary scan results and label inline validation as non-independent.

## Anti-Patterns to Avoid

- Subagents writing tracked files or returning long prose inline instead of verified `<private-scratch-dir>` atomic artifacts (inline is fallback only).
- Running research and assembly in parallel, creating multiple learnings in one run, or duplicating a high-overlap doc instead of updating it.
- Asserting code behavior or merge state from conversation memory instead of defining source lines and PR numbers.

## Headless Mode Output

Emit the structured report and return (no follow-up menu; active caller owns continuation). Terminal signal: `Documentation complete` or `Documentation skipped`.

```text
✓ Documentation complete (headless mode)

File: docs/solutions/<category>/<filename>.md  (created | updated)
Track: <bug | knowledge>
Category: <category>
Overlap: <none | low | moderate — see <path> | high — existing doc updated>
Grounding: <clean | N flags adjudicated (X fixed, Y annotated, Z confirmed) | N claims softened or corrected | degraded — merge-state claims unverified offline>
Instruction-file edit: <none needed | gap noted, not applied>
CONCEPTS.md: <scanned, no qualifying terms | created with N entries (M seeded from the learning's area) | updated — N added, N refined>
Refresh recommendation: <none | scope hint for spec-compound mode:refresh>

Documentation complete
```

On skip:
```text
✗ Documentation skipped (headless mode)

Reason: <one-sentence explanation>

Documentation skipped
```

## Interactive Mode Output

```text
✓ Documentation complete

Ran Full mode.
Auto memory: <N relevant entries used | none>
Execution: <dispatched | inline-serial (`dispatch_authorization_missing` | `subagent_capability_missing` | `worker_capability_unproven`)>

Research Results:
  ✓ Parent classification: <problem_type> in <module>, category: <category>/
  ✓ Parent drafting: <key fixes/guidance>
  ✓ Related Docs Finder: <related count / overlap>
  ✓ Session History: <prior sessions surfaced | skipped (`restricted_read_authorization_missing`) | no relevant prior sessions>

Grounding Validation:
  ✓ Mechanical check: <summary>
  ✓ Semantic validator: <summary> (<independent | inline non-independent>)

Files written:
- docs/solutions/<category>/<filename>.md (created | updated)
- CONCEPTS.md (<scanned, no qualifying terms | created with N entries: ... | updated — ...>)

Refresh recommendation: <none | narrow scope hint for spec-compound mode:refresh>
```

When updating an existing doc due to high overlap in interactive mode, report `✓ Documentation updated (existing doc refreshed with current context)` with the matched overlap path, updated dimensions, and `last_updated: YYYY-MM-DD`. Return to active caller or end the turn without a "What's next?" menu (cross-doc maintenance routes to `spec-compound mode:refresh` via `Refresh recommendation`; the report grants no new maintenance or landing authority).
