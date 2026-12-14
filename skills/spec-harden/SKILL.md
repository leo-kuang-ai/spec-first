---
name: spec-harden
description: "Compress and refactor other agent-facing skills or prompts with A/B probe verification, and sink repeat mistakes into code. Use spec-write-skill to create skills, skill-upper for evals, darwin-skill for prompt search, spec-debug for fixes, or spec-work for delivery."
argument-hint: "[mode:plan | mode:apply | audit-gen] [target:<pct>] [scope:<paths> | mistake:<class>]"
---

<!-- Adapted from backnotprop/pstack@f9979ee under MIT License. See co-located THIRD_PARTY_NOTICES.md. -->

# Harden & Prune (`spec-harden` v6.7)

Shrink **Active Context Tokens** (`tier1_entry` + `tier2_hot_ref`) and remove over-scaffolding for frontier models while preserving covered behavior. Set `HARDEN_IR` to `<this-skill-dir>/scripts/harden-ir.cjs` (`$SKILL_DIR/scripts/harden-ir.cjs` when injected); its header lists all flags. Commands emit JSON with exit codes `0` (pass), `1` (verification failure), and `2` (rejected input).

## Modes and Decision Boundaries

- **`mode:plan` *(default, read-only)***: Make zero edits. Report the `scan` radar, the `[CODE]`/`[EVAL]`/`[BLIND]` invariant map, concrete probe commands, and projected savings to stdout (never into the target directory), then wait for approval. A compact file (`<= 3 KB`) is a hint to skip it, not a reason to stop.
- **`mode:apply`**: Execute in strict order:
  1. Run `scan --json > <baseline.json>` while the working tree holds the original.
  2. Stage `--orig` and the candidate outside the working tree; leave the working tree on the original until the probe verdict is in.
  3. Read [Verification & Sealing Contract](references/verification-and-sealing.md), then run `bench` with `--baseline` (and targeted repair or `bisect` on failure).
  4. Apply only an accepted candidate or verified repair; stop on failure or rejection.
  5. Seal with `verify --tier 0 --baseline <baseline.json> --bench-receipt <receipt.json> --ratchet --json`, then run the target project's lint, typecheck, and tests.
- **`audit-gen`**: Run `node "$HARDEN_IR" audit-gen` to count all anchored (`<!-- HIGH_LEVERAGE_ANCHOR -->`) or large (`>= 8 KiB`) files and list up to 25 (anchors first, then size). When a routes contract exists, correlate the queue with `scan --routes` and observed failures rather than size alone. A bare-model pass (`skill-up run --baseline`, `without_skill`) only suggests retirement; require a counterexample pair before cutting.
- **Proceed autonomously:** Once `mode:apply` is authorized, drive the full loop through sealing and project checks without pausing mid-flow.
- **Zero-edit outcome:** Retaining the original unchanged when evidence does not justify cutting is a valid completed audit.
- **Pause and ask only when:** (1) `mode:plan` awaits approval, (2) `skill-up` is unavailable and needs fallback confirmation, or (3) any `--allow-*` escape hatch is needed (requires counterexample review).
- **Hard exits (non-overridable):** Never edit generated runtime mirrors (`.claude/`, `.codex/`, `.cursor/`, `.agents/`, `.kiro/`, `.qoder/`, `.opencode/`, `.zcode/`, `.pi/`). Never delete a guardrail without reading its enforcing code and test. Creating a `git commit` requires separate approval.
- **Must not infer:** Limit equivalence claims to passing independent probes. Report functional pass, top verdict (for example `verified_equivalent`), runtime cost efficiency (`context_efficiency`, distinct from static bytes), and adoption decision separately. Never treat repeated checks of one generated artifact as multiple independent model runs.

## Four Must-Keep Classes and Coverage Gate

Protect these four classes unless backed by inspected `[CODE]` or executable `[EVAL]`:

1. **Trigger and routing:** frontmatter `description`, activation conditions, explicit routing exclusions.
2. **Output contracts:** required fields, JSON/frontmatter schemas, and downstream-consumed routing fields, queues, or anchors.
3. **Boundaries and gates:** authorization scope, read-only limits, real blockers and stop conditions, `honest-closeout`, redaction, source/runtime boundary, and real-anchor stamping.
4. **Private facts:** internal flags and tokens (for example `mode:agent`, `type: task-pack`) and local paths.

Tag high-risk invariants before cutting:

- **`[CODE]`**: After reading the enforcing code and tests, delete post-hoc validation or error-branch prose; keep first-pass generation contracts (required fields, enums, triggers) unless the validator emits self-correcting schema hints.
- **`[EVAL]`**: Verify with an independent probe that fails on a known-bad mutation; prefer `expect` -> `rule_based`/`script` -> independent `agent_judge` plus a nearby counterexample.
- **`[BLIND]`**: Forbid blind deletion. Synthesize a minimal probe first, or apply lossless syntax tightening only.

## Workflow

1. **Scan (zero LLM tokens):** Run `node "$HARDEN_IR" scan --repo <dir> --scope <p1,p2> [--routes <contract.json>] --json > <baseline.json>`. Default scope is `AGENTS.md`, `CLAUDE.md`, and `skills` (`--preset generic` adds `.cursor/rules`). Without `--json`, inventories (`files`, `code_files`, `ruler_hashes`) are counts only and unusable as baselines (`baseline_invalid`). Prioritize `tier1_entry` + `tier2_hot_ref`, `code_shadow_candidates_top10`, and `sibling_clusters_top10`. Check `external_entry_refs` (outside scope), `entry_non_file_links` (existing non-regular targets), and `unreadable_inputs`.
2. **Compress (Frontier-Model Transforms):** Cut only when there is an observable benefit hypothesis (observed misjudgment, duplicate read, or non-decision-changing prose) and a protecting probe.
   - **Code-Shadow -> CLI Contract Pointer:** Remove post-hoc validation prose restating local scripts; keep the command, first-pass generation fields, and semantic failure boundaries.
   - **Sibling Boilerplate & Generic Tutorials -> Base + Delta / Drop:** Pull shared persona or template sections into one base plus delta cards; drop generic debugging or style tutorials that frontier models handle natively.
   - **Procedural `How` & Legacy Over-Defensiveness -> Declarative `What` + Calibrated Stops:** Replace step-by-step recipes, blanket style warnings, and legacy defensive rules that constrain or prematurely halt frontier models with target deliverables, decision boundaries, and fail-closed exits.
   - **Cold-Path Templates/Examples -> Renderer or Contextual Lazy Pointer:** Offload bulky templates to a renderer or move low-frequency branches behind an observable trigger; keep references one-hop reachable and check that extra retrieval does not erase savings.
   - **Recurring Mistakes -> Code-Before-Cut:** Sink verified repeat deterministic defects into schema or lint checks (incremental ratchet; inline exceptions require concrete `reason=...`, `expires=<YYYY-MM-DD>`, `approved-by=...`) plus red/green tests, then delete the prose.
3. **Verify, Repair, and Seal:** Read [Verification & Sealing Contract](references/verification-and-sealing.md) whenever planning concrete `bench`/`skill-up` probe commands, using `--routes`, running `bench`, `bisect`, or `verify`, handling `--cand-dir`, ruler edits, non-zero exit codes, or requesting any `--allow-*` escape hatch.
4. **Closeout and Done Criteria:**
   - Record `verification-run-summary` and `honest-closeout`. Report covered probe pass counts, top verdict, measured `context_efficiency` with coverage (mark runtime cost unknown when only static bytes exist), every `degraded` entry, all `tier_changes` from the JSON output, and `[BLIND]` scope.
   - Report gaps only against **explicit user targets** (remaining gap, protected must-keep clauses, and feasible next probe). CLI `--target` defaults to `70` for reporting and does not fail `verify` unless `--enforce-target` is passed; never treat `meets_target: false` without an explicit user target as a mandate to keep cutting. Stop unless another cut has a measurable benefit and a protecting probe, and never drop must-keep clauses to hit a numeric target.
   - **Done when (`mode:apply`):** `verify --tier 0 --baseline <baseline.json> --bench-receipt <receipt.json> --ratchet --json` exits `0`, closeout is reported honestly, and target project lint, typecheck, and tests pass.
