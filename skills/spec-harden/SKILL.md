---
name: spec-harden
description: "Compress and refactor OTHER agent-facing skills/prompts (minimize active runtime context tokens, un-cage frontier models, verify covered probes pass) and sink recurring mistakes into code. Not for creating new skills (skill-creator), authoring eval suites (skill-upper), autonomous prompt search (darwin-skill), bug fixes (spec-debug), or feature delivery (spec-work)."
argument-hint: "[mode:plan | mode:apply | audit-gen] [target:<70%>] [scope:&lt;paths&gt; | mistake:&lt;class&gt;]"
---

&lt;!-- Adapted from backnotprop/pstack@f9979ee under MIT License. See co-located THIRD_PARTY_NOTICES.md. --&gt;

# Harden & Prune (`spec-harden` v6.4)

Shrink **Active Context Tokens** (`tier1_entry` + `tier2_hot_ref`) and remove legacy micromanagement from target skills without breaking covered behavior. Resolve `HARDEN_IR` as `<this-skill-dir>/scripts/harden-ir.cjs` (use `$SKILL_DIR/scripts/harden-ir.cjs` when injected; do not assume CWD contains `skills/spec-harden/`).

## Modes & Hard Boundaries

- **`mode:plan` *(default, read-only)***: zero edits; report `scan` static radar, `[CODE]`/`[EVAL]`/`[BLIND]` invariant map, probe command(s), and projected savings; wait for approval.
- **`mode:apply`**: refactor target skill(s), verify via `bench`, seal with `verify --tier 0 --baseline <base.json> --bench-receipt <receipt.json> --ratchet --json`, and report functional pass, measured `context_efficiency` (with coverage denominator), and verified vs `[BLIND]` scope. Never claim zero regression beyond what an independent, passing probe verified.
- **`audit-gen`**: run `node "$HARDEN_IR" audit-gen --json` for a static retest queue of anchored (`<!-- HIGH_LEVERAGE_ANCHOR -->`) or large files; when retiring crutches on a new model, run native `skill-up run --baseline` (`without_skill`) first—if the naked model already passes, retire instead of compressing.
- **Hard exits (non-overridable):** stop early on compact files (`<= 3 KB`); never edit runtime mirrors (`.claude/`, `.codex/`, `.cursor/`, `.agents/`, `.kiro/`, `.qoder/`, `.opencode/`, `.zcode/`, `.pi/`); never delete a guardrail without reading its enforcing code & test; commit requires separate approval.

## Four Must-Keep Classes & Coverage Gate

Never cut these unless backed by `[CODE]` (inspected enforcing code/test) or `[EVAL]` (executable behavioral probe):
1. **触发与路由**：Frontmatter `description`、激活条件、显式路由排除。
2. **输出契约**：必填字段、JSON/Frontmatter Schema、下游消费锚点。
3. **边界与门禁**：授权、只读、`honest-closeout`、脱敏、Source/Runtime 边界与真实锚点标记。
4. **私有事实**：内部 flag/token（如 `mode:agent`、`type: task-pack`）与本地路径。

Tag high-risk invariants before cutting:
- **`[CODE]`**: delete *post-hoc validation / error-branch prose*; retain *first-pass generation contracts* (required field names, enums, triggers) unless the validator emits self-correcting schema hints.
- **`[EVAL]`**: verify with an independent probe that fails on a known-bad mutation; prefer `expect` → `rule_based`/`script` → independent `agent_judge` + 1 nearby counterexample.
- **`[BLIND]`**: forbid blind deletion (synthesize a minimal probe first, or apply lossless syntax tightening only).

## Workflow

1. **Scan (`0 token`):** `node "$HARDEN_IR" scan --scope <scope> --json > <baseline.json>`. Prioritize `tier1_entry` + `tier2_hot_ref`, `code_shadow_candidates`, and `sibling_clusters`.
2. **Five Compression Transforms:**
   - **Code-Shadow → CLI Contract Pointer:** delete post-hoc validation prose re-explaining local scripts; keep command, generation fields, and semantic failure boundaries.
   - **Sibling Boilerplate → 1 Base + Delta Cards:** pull shared persona/template sections into one base; shrink siblings to triggers + unique blind spots + exclusions.
   - **Procedural `How` → Declarative `What` + Fail-Closed:** replace step-by-step crutches with target state and stop conditions.
   - **Cold-Path Templates/Examples → Renderer or Lazy Ref:** move bulky examples out of hot paths.
   - **Recurring Mistakes → Code-Before-Cut:** sink verified repeat defects into Schema/Lint (incremental Ratchet; inline exceptions require concrete `reason=...`, `expires=<YYYY-MM-DD>`, `approved-by=...`) + red/green test, then delete prose.
3. **Verify & Repair:**
   - Run `node "$HARDEN_IR" bench` (`--orig/--cand --repo <dir> --target-rel <rel>` or `--repo <dir> --cand-dir <dir>` with optional `.harden-deleted.json`, `--ruler-paths <paths>`, `--strict-pareto`, `--timeout-ms 1800000`, `--keep-outputs-dir <dir>`; escape hatches `--allow-eval-edits`/`--allow-pass-regression` degrade receipt verdict and require manual counterexample review) `> <receipt.json>`. Note: `--k 3` executes `6` full runs (`2 × 3`); for expensive LLM evals start with `--k 1` or `--k 3 --pass-threshold 2`. Probes receive `HARDEN_TARGET_FILE`, `HARDEN_WORKSPACE`, `HARDEN_OUTPUT_DIR`, and `HARDEN_METRICS_FILE` (`{ "input_tokens": number, "turns": number }`).
   - When `evals/eval.yaml` exists and `toolchain.skill_up_installed` is `true`, pass `skill-up run <eval.yaml> --output-dir "$HARDEN_OUTPUT_DIR"` as `--cmd` (`bench` auto-parses `result.json` metrics). If `false`, ask to install `skill-up` or confirm deterministic fallback and disclose live LLM evals did not run. **Trust boundary:** overlay writes/deletes are path- and symlink-contained inside the temp dir and skip external symlinks/sockets; `--repo` mode symlinks `node_modules` and inherits current `env` (trusted repos only).
   - **On failure:** for LLM evals or `--cand-dir` diffs, inspect preserved transcripts in `--keep-outputs-dir` (or `skill-up compare`) and do 1-shot targeted repair; for single-file deterministic probes, run `node "$HARDEN_IR" bisect` with the exact same `--cmd`, `--k`, and `--strict-pareto`.
   - **Seal delivery:** run `node "$HARDEN_IR" verify --tier 0 --baseline <baseline.json> --bench-receipt <receipt.json> --ratchet --json` (escape hatches `--allow-modified-ruler`/`--allow-pass-regression` only for audited Code-Before-Cut or noisy-LLM exceptions) (rejects any baseline diff not covered by `verified_receipt`) plus the target project's lint/typecheck/test commands.
4. **Closeout:** record `verification-run-summary` + `honest-closeout`. If below target (default `70%` goal), never cut must-keep clauses; offer tradeoffs in order: `① 引用/Base+Delta -> ② 声明式压缩 -> ③ 代码卸载 -> ④ 外置冷路径示例`.