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

1. **Inventory.** Run `scan` and `audit-gen` over the complete Skill directory. Include `SKILL.md`, all references and agents, scripts, assets, contracts, evals, tests, notices, and documentation. Do not use `--prompt` for a package audit.
2. **Map consumers.** For each file, record its loading trigger, downstream consumer, source owner, runtime tier, direct links, sibling overlap, and generated-runtime boundary.
3. **Classify evidence.** Separate deterministic enforcement (`[CODE]`), independent task probes (`[EVAL]`), and prose-only or untested behavior (`[BLIND]`). Do not delete a critical `[BLIND]` rule before creating a discriminating positive and adversarial probe.
4. **Choose disposition.** Remove decision-neutral repetition, merge rules at one owner, move low-frequency content behind one-hop triggers, sink deterministic constraints into scripts or schemas, and keep domain invariants. Treat model-compensating scaffolding as an ablation candidate rather than an automatic deletion.
5. **Optimize in waves.** Process the entry and discovery layer, hot references, conditional references and agents, deterministic scripts/contracts, evals/tests, and notices/docs. A wave may be partial, but the package closeout waits for every ledger row.
6. **Verify consumers.** Re-run source contracts, tests, route budgets, multi-host projection checks, and the relevant task probes after all waves. Recheck direct links, on-demand reachability, script ownership, eval integrity, and source/runtime separation.
7. **Seal the package.** Report hot-context delta, total-package delta, per-surface dispositions, unresolved evidence, model-compensating rules reviewed, and real-task/live-model evidence separately. A static byte reduction cannot close a behavior or field-outcome gap.

Use the deterministic closeout check after editing the ledger.

```bash
node skills/spec-harden/scripts/harden-ir.cjs audit-seal \
  --repo <repo> --audit <audit-gen.json> --json
```

The command refreshes the package inventory and compares every ledger path and source hash with the current tree. It exits incomplete when a row lacks an evidence tier, remains `evidence_missing`, or omits owner, source reference, or next action for a non-`retain`/`protect` disposition. `[BLIND]` deletion candidates also need separate positive and adversarial probe references.

## Strong-model adaptation

Strong models generally need less generic self-discipline prose and more precise authority, tool, artifact, and oracle contracts. During each file review:

- preserve permanent invariants and move them toward schemas, scripts, tests, or exit gates;
- challenge legacy step-by-step scaffolding with a fresh positive and adversarial task pair;
- remove or shorten a model-compensating rule only when the new model passes the same task contract without it;
- keep context order, retrieval triggers, tool schemas, error recovery, checkpointing, and handoff semantics explicit;
- measure runtime retrieval, reasoning, retry, compaction, and artifact outcomes when live evaluation is available.

The final recommendation is `adopt`, `keep_open`, or `no-change` per package. Missing live-model or field evidence remains an explicit residual, not an implied pass.
