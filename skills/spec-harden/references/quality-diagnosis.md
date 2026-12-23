# Quality Diagnosis

Read this reference for a package audit or any change affecting cross-file behavior, routing, authorization, contracts, scripts, projections, or evaluation. It is a diagnosis guide, not a rigid state machine.

## 1. Establish the Contract and Freeze Cases

Record the real task, intended user, trigger and exclusions, required inputs, output artifact, authority boundary, downstream consumers, completion evidence, and fallback when a tool or input is unavailable. Ground every fact in current source, tests, contracts, logs, or owner evidence. Treat historical reports, provider output, and unverified model claims as `advisory` until confirmed.

Before drafting any candidate edit, freeze four distinct cases:
1. **Known failure (red-to-green target):** reproduces the real defect on Arm A and passes on Arm B.
2. **Adjacent valid case:** close positive control proving the fix does not over-trigger or break nearby tasks.
3. **Protected invariant:** high-value existing rule (authorization, read-only boundary, evidence honesty, schema contract).
4. **Adversarial negative:** malformed input, untrusted data-plane instruction, or boundary violation that must be rejected.

For each case, record its input, expected route or artifact, forbidden side effects, source references, and independent judge. When using `--defect-cmd`, verify that **each individual defect assertion fails on unmodified Arm A** (prefer separate `--defect-cmd` labels per distinct defect so one genuine failure never masks a tautological assertion that already passed on Arm A). If no defect or measurable cost opportunity can be reproduced, classify the audit as `no-change` or `evidence_missing` instead of fabricating improvements.

## 2. Inspect Both Cost Axes

Evaluate cost across two independent axes before proposing edits:

- **Discovery Layer (`activation_index`):** Frontmatter `name` and `description` are loaded on every turn for skill routing. Check `description_est_tokens`, `description_chars`, explicit trigger conditions, explicit exclusions (routing boundaries to **real colliding sibling skills** from `catalog-audit` — never copy generic exclusions from unrelated skills such as `spec-harden`), and sibling token collisions reported by `scan` / `audit-gen`. A bloated or ambiguous `description` degrades routing across the entire skill catalog.
- **Body & Runtime Layer:** Measure `hot_followed` bytes/estimated tokens (entry + `must_read` + direct links) versus `on_demand` references, and compare against measured runtime cost (`input_tokens`, `output_tokens`, `reasoning_tokens`, `cached_input_tokens`, `tool_calls`, `turns`, `cost_usd`). Static byte reduction does not guarantee lower runtime cost if moving prose triggers extra reads or reasoning loops. When trimming worked examples or output templates, preserve every required section header, table column schema, and non-interactive/fallback formatting rule, and remove any dangling self-references to deleted examples.

## 3. Cover the Full Package (Orthogonal Ledger)

Build a per-file ledger covering every file in the authorized scope. Assign two orthogonal attributes to each file or rule:

- **Evidence Tier:**
  - `[CODE]`: enforced by deterministic scripts, schemas, or passing unit/contract tests.
  - `[EVAL]`: verified by an independent probe that rejects a known bad variant and accepts a close positive.
  - `[BLIND]`: untested or relying only on prose/self-review. Never delete critical `[BLIND]` behavior without first building a discriminating probe.
- **Disposition:** `retain`, `modify`, `merge`, `move_on_demand`, `delete_candidate`, `protect`, or `evidence_missing`.

Review every applicable surface (small files are never exempt — a 15-line route or contract file often carries more decision weight than a 400-line reference):

- `SKILL.md`: purpose, trigger precision, exclusions, argument mirroring (for hosts stripping `argument-hint`), authority boundary, host-projectable script paths, and completion contract.
- `references/`, personas, and agents: consumer, loading trigger, overlap, contradictions, and stale commands.
- `scripts/`: deterministic ownership, schema and exit codes, symlink/path/injection boundaries, and whether prose promises stronger guarantees than code enforces (`hard gate` vs `loud convention`).
- `assets/`, JSON, YAML, templates, and contracts: schema versions, fields, downstream consumers, compatibility, and source-vs-runtime boundaries.
- `evals/` and tests: positive controls, negative/adversarial cases, independent judging, ruler integrity, and blind spots.
- Notices and docs: license attributions (`THIRD_PARTY_NOTICES.md`, `LICENSE`), active links, and user guides.

## 4. Sinking Priority, Degrees of Freedom, and Frontier Model Hygiene

Apply these constitutional and frontier-model filters before drafting prose edits:

1. **Sink before rewriting (`L0` > `L1` > `L2` > `L3` > `L4`):** If the failure is a recurring deterministic mistake (invalid JSON, missing field, wrong path, unescaped symlink, forgotten link), fix it at the lowest durable layer — `L0` schema/type, `L1` fast static linter, `L2` executable script/oracle, or `L3` exit gate — with a red-to-green test, rather than adding `L4` prompt prose. Keep `L4` prose focused on intent, semantic judgment, and first-pass routing facts.
2. **Match Degrees of Freedom to task fragility:**
   - **High fragility (Low freedom):** destructive writes, releases, migrations, sealing, or strict schemas — enforce deterministic scripts, fixed steps, and hard stop gates.
   - **Medium fragility (Medium freedom):** structured reports, PR reviews, multi-file plans — provide parameterized templates, required fields, and clear decision rubrics.
   - **Low fragility (High freedom):** exploration, architecture trade-offs, open diagnosis — provide goals, principles, and explicit stop conditions rather than rigid micro-steps.
3. **Frontier reasoning-model hygiene (`prompt_hygiene` sensors in `scan`):**
   - **Zero contradictions:** Literal-execution models (Claude 4.x, GPT-5/Codex, Gemini 3.x) stall or inflate `reasoning_tokens` when instructions conflict (e.g., strict read-only claims paired with unguarded mutation commands, or entry vs reference drift).
   - **Cache-friendly prefix & Context-First ordering:** Keep static entry/system prefixes free of dynamic timestamps, random IDs, or session variables so Prompt/Implicit Caching stays intact; place large data payloads before the task instruction and acceptance criteria.
   - **Calibrate eagerness, verbosity, and over-thinking:** Explicitly bound exploration depth (prevent unbounded tool loops) and proceed-vs-pause authority (prevent premature hand-back); state desired output verbosity and explicit permission to report missing evidence instead of speculating; strip legacy CoT/double-check boilerplate and hard-coded `temperature=0` on reasoning models; watch `reasoning_tokens` spikes in `bench`.
   - **External state over chat compaction (long-running skills):** Multi-turn workflows should checkpoint progress into structured files or explicit checklists rather than relying on lossy conversation history.
   - **Model-profile binding:** When a live model probe is run, pass a JSON `--profile` containing at least `provider` and `model`, and preferably `model_snapshot`, `reasoning_effort`, `host_runtime`, `tool_manifest_sha256`, `context_policy`, and `prompt_revision`. Baseline, bench, bisect, and verify must use the same profile digest. A result without a profile is current-run evidence only and cannot support cross-model generalization.
   - **Runtime context trace:** Prefer probe metrics for `retrieval_reads`, `retrieval_required_hits`, `retrieval_wasted_reads`, `tool_result_tokens`, `compaction_count`, `compaction_preserved_items`, `progress_checkpoint_writes`, `progress_checkpoint_recalls`, `recovery_attempts`, and `recovery_successes`. Static hot/cold bytes do not prove that the strong model retrieved the right context or retained it across compaction.
   - **Tool-contract audit:** Treat tool names, schemas, overlap, return size, and recoverable error messages as part of the Skill surface. A prompt change that improves prose while increasing wrong-tool calls or unrecoverable tool failures is not a quality improvement.
4. **Invariant vs `model_compensating`:** Tag high-cost or high-risk rules with optional inline decay metadata (`<!-- harden-rule: class=compensating|invariant added_for=<model> [recheck=<trigger>] -->`). On model upgrades, `audit-gen --target-model <model>` ranks model-changed `compensating` rules in `ablation_candidates` while protecting `invariant` clauses. Model-name differences trigger review and leave ablation evidence unmeasured. Always run positive and adversarial probes before deletion; retiring a protected anchor requires counterexample review, explicit authorization, and `--allow-anchor-retirement`.
5. **Trace-driven regression mining (`mine-traces`) & global catalog audit (`catalog-audit`):** Before calling a Skill `[BLIND]`, run `mine-traces` to extract `advisory_draft` regressions from git `fix` commits and `docs/solutions/`. For multi-skill repos, run `catalog-audit` to measure total Discovery Layer token budget, inspect the `N x N` routing confusion matrix, and consolidate cross-skill boilerplate.
6. **Existing test failure triage (`brittle_test_coupling`):** Inspect `brittle_test_coupling` from `scan` before editing, and classify every failing existing test into one of three buckets (never silently weaken a test):
   - **`true_regression`:** real user/consumer behavior or boundary broke -> **hard block**; fix the candidate or `bisect`, do not touch the test.
   - **`brittle_assertion`:** behavior is intact, but the test literally greps old phrasing or moved paths -> cite `file:line`, request owner approval, upgrade it to a behavior/contract assertion, and seal explicitly via `--allow-eval-edits` + `--allow-modified-ruler` (or upgrade the brittle tests in a separate pre-refactor pass).
   - **`obsolete_scaffolding`:** locks a retired `model_compensating` rule -> prove the new model passes positive and adversarial probes without it, then retire explicitly with authorization.

## 5. Quality Dimensions (Non-Compensatory)

Check only dimensions relevant to the target Skill and cite concrete evidence for each finding. Never collapse these into a composite score that hides a critical authorization, security, or correctness defect:

1. Behavior completes the real task and an adjacent valid case.
2. Discovery triggers neither misroute nor omit supported cases (no unguarded sibling collisions).
3. Required business, failure, and boundary cases are represented.
4. Entry, references, scripts, contracts, tests, and multi-host runtime projections agree.
5. Guidance preserves strong-model judgment and removes generic repetition.
6. Context loads at the narrowest useful point without inducing extra retry loops.
7. Authorization, privacy, evidence, mutation, and handoff claims stay strictly within their proof (`hard gate` vs `loud convention`).
8. Deterministic facts belong to scripts/schemas/tests; semantic adequacy stays with the model or owner.
9. Both a close positive and an adversarial negative case distinguish the proposed behavior.

## 6. Goal Selection and `no-change` Closeout

- **`slimming`:** Preserves verified behavior and lowers declared hot/runtime context; enforces the hot ratchet.
- **`quality_repair`:** Fixes a reproduced defect; allows minimal documented growth without the hot ratchet.
- **`combined`:** Enforces the hot ratchet and reports quality and cost independently.

Close a `no-change` audit only when the real task, consumer, authorized scope, full file disposition ledger, at least one positive and one negative case, and residual `[BLIND]` gaps are explicitly recorded.

## 7. Tiered Decision Packet Template

Present every `mode:plan` and `mode:apply` closeout using the four non-compensatory evidence layers defined in `SKILL.md` (mark unrun layers `not_run` or `unmeasured`):

- **Structure (`Structure`):** `optimization_goal`, full-package `coverage_ledger` completion, `activation_index` (tokens, trigger clarity, collisions), `hot_followed` / `total_package_byte_delta` / `per_surface_deltas`, `tier_changes`, and multi-host projection check status (`not_run` in `mode:plan` unless run read-only).
- **Behavior & Oracle (`Behavior & Oracle`):** Protection probes (`--cmd`), red-to-green defect probes (`--defect-cmd` -> `defect_fixes_verified`), `verdict`, `post_optimization_review` (`status`, reviewer, `fresh_source_eval`, P0–P3 found/fixed, or `not_run_reason`), `brittle_test_coupling` triage, and any ruler or anchor exceptions.
- **Cost & Reviewability (`Cost & Reviewability`):** Runtime `context_efficiency` (`input_tokens`, `output_tokens`, `reasoning_tokens`, `cached_input_tokens`, `turns`, `cost_usd`, `--aa-receipt` noise status) and review diff footprint.
- **Field Outcome & Residuals (`Field Outcome`):** Live-model/real-task evidence (if run), every `degraded` code, residual `[BLIND]` gaps, and explicit recommendation (`adopt` | `no-change` | `keep_open`).

## Behavior evidence for strong models

A blind comparison of two Skill texts is evidence about a judge's prompt preference. Behavior evidence requires two fresh execution arms to produce task artifacts, result records, and metrics under the same task set and profile. Use `scripts/task-eval.cjs` as described in Verification and Sealing, with a trusted runner that owns session isolation and independent grading. Keep development cases separate from a frozen holdout set.
