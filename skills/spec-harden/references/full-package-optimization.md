# Full-Package Skill Optimization

Use this reference when the target is an existing Skill package. The unit of work is the complete source package under the authorized scope, not only the entry prompt or the default hot route.

## Completion contract

The package is complete only when every source file in `coverage_ledger` has:

- a surface classification and runtime tier;
- an evidence tier such as `[CODE]`, `[EVAL]`, or `[BLIND]`;
- a disposition such as `retain`, `modify`, `merge`, `move_on_demand`, `delete_candidate`, `protect`, or `evidence_missing`;
- an owner, source reference, and next action when the disposition is not `retain` or `protect`;
- an explicit reason when it remains `evidence_missing` or `[BLIND]`.

`retain` and `protect` are valid optimization outcomes. “Full package” means every file receives an evidence-backed decision. It does not require every file to become shorter or every invariant to be rewritten.

## Package loop

1. **Inventory.** Run `scan` and `audit-gen` over the complete Skill directory with `--goal <goal>` and, when a routes contract exists (e.g., `src/cli/contracts/workflow-entry-budget.json` in `spec-first`), pass `--routes <contract.json>` so `link_graph` fallback does not inflate hot context. Include `SKILL.md`, all references and agents, scripts, assets, contracts, evals, tests, notices, and documentation. Do not use `--prompt` for a package audit. Inspect `package_summary` (bytes and estimated tokens by `surface` and `wave`), wave-ordered `optimization_backlog`, and per-row `signals` (`anchored_headings_count`, `compensating_rules_count`, `prompt_hygiene_count`, `large_fenced_blocks_count`, `fenced_bytes`, `code_shadow`, `duplicate_overlap`, `sibling_boilerplate`, `is_orphan`, `brittle_tests_count`, `discovery_missing_exclusion`, `discovery_sibling_overlaps`).
2. **Map consumers.** For each file, record its loading trigger, downstream consumer, source owner, runtime tier, direct links, sibling overlap, and generated-runtime boundary.
3. **Classify evidence.** Separate deterministic enforcement (`[CODE]`), independent task probes (`[EVAL]`), and prose-only or untested behavior (`[BLIND]`). Every sealed row (including `[BLIND]`) must replace the stock `static_inventory_only` basis with a reviewed `evidence_basis`; `[CODE]`/`[EVAL]` rows must also cite a verifiable `source_ref`, and `[BLIND]` rows must provide a reviewed `reason` (stock `audit-gen` placeholder text fails sealing). Do not delete a critical `[BLIND]` rule before creating distinct positive and adversarial probes.
4. **Choose disposition.** Remove decision-neutral repetition, merge rules at one owner, move low-frequency content behind one-hop triggers, sink deterministic constraints into scripts or schemas, and keep domain invariants. Treat model-compensating scaffolding as an ablation candidate rather than an automatic deletion.
5. **Optimize in waves (`wave` 1–6).** Process Wave 1 (`entry_and_discovery`), Wave 2 (`hot_references`), Wave 3 (`conditional_refs_and_agents`), Wave 4 (`scripts_and_contracts`), Wave 5 (`evals_and_tests`), and Wave 6 (`notices_and_docs`). After each wave edit, run `audit-gen --carry-over <prior-audit.json>` so unchanged files retain verified decisions while edited files are automatically invalidated (`stale_due_to_edit: true`, `disposition: evidence_missing`) until re-verified.
6. **Verify consumers & run independent review.** Re-run source contracts, tests, route budgets, full-package multi-host projection checks (`preflight --check-projections [--ratchet-on both]`), and the relevant task probes after all waves. Recheck direct links, on-demand reachability, script ownership, executable permissions, eval integrity, and source/runtime separation. Automatically run independent post-optimization review **preferring a fresh read-only subagent** on current disk source + diff (applying `spec-code-review` `mode:report-only` & fresh-source eval for prose), resolve any P0–P2 findings, re-verify, and record `<worktree>/.harden/review.json` via `review-record` (or honest `status: not_run` with reason if subagent dispatch is unavailable).
7. **Seal the package.** Report hot-context delta (`hot_followed_byte_delta`), total-package delta (`total_package_byte_delta`), `per_surface_deltas`, per-surface dispositions, `post_optimization_review`, unresolved evidence, model-compensating rules reviewed, and real-task/live-model evidence separately. A static byte reduction cannot close a behavior, review, or field-outcome gap.

Use the deterministic closeout check after editing the ledger, or bind ledger and review receipts directly into final sealing via `verify --tier 0 --audit-ledger <audit-gen.json> --review-receipt <review.json>`:

```bash
node skills/spec-harden/scripts/harden-ir.cjs audit-seal \
  --repo <repo> --audit <audit-gen.json> --json

node skills/spec-harden/scripts/harden-ir.cjs verify --tier 0 \
  --repo <repo> --baseline <worktree>/.harden/baseline.json \
  --bench-receipt <worktree>/.harden/receipt.json \
  --audit-ledger <audit-gen.json> \
  --review-receipt <worktree>/.harden/review.json \
  --goal <goal> --ratchet --json
```

`audit-seal` refreshes the package inventory (resolving relative `routes_source.path` against `--repo` and checking `routes_source.sha256`) and strictly verifies `source_inventory_digest` and every row's 64-hex `sha256` against the current tree. It exits incomplete when a row lacks a valid hash, remains `evidence_missing` or `stale_due_to_edit`, leaves `evidence_basis` as `static_inventory_only`/`stale_after_source_edit` or a `[BLIND]` `reason` as stock placeholder text, claims `[CODE]`/`[EVAL]` without a verifiable `source_ref`, or omits `owner`, `source_ref`, or `next_action` for a non-`retain`/`protect` disposition. `[BLIND]` deletion candidates also require distinct `positive_probe_ref` and `adversarial_probe_ref` values.

## Strong-model adaptation

Strong models generally need less generic self-discipline prose and more precise authority, tool, artifact, and oracle contracts. During each file review:

- preserve permanent invariants and move them toward schemas, scripts, tests, or exit gates;
- challenge legacy step-by-step scaffolding with a fresh positive and adversarial task pair;
- remove or shorten a model-compensating rule only when the new model passes the same task contract without it;
- keep context order, retrieval triggers, tool schemas, error recovery, checkpointing, and handoff semantics explicit;
- measure runtime retrieval, reasoning, retry, compaction, and artifact outcomes when live evaluation is available.

The final recommendation is `adopt`, `keep_open`, or `no-change` per package. Missing live-model or field evidence remains an explicit residual, not an implied pass.
