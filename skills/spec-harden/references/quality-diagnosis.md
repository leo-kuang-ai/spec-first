# Quality Diagnosis

Read this reference for a package audit or any change involving cross-file behavior, routing, authorization, contracts, scripts, or evaluation. It is a diagnosis guide, not a mandatory workflow state machine.

## Establish the contract

Record the real task, intended user, trigger and exclusions, required inputs, output artifact, authority boundary, consumers, completion evidence, and fallback when a tool or input is unavailable. Use current source, tests, contracts, logs, and owner evidence. Treat historical reports, provider output, and model claims as advisory until confirmed.

## Cover the package

Build a disposition ledger for every file in the authorized scope. Use one of `retain`, `modify`, `merge`, `move_on_demand`, `delete_candidate`, `protect`, or `evidence_missing`.

Review each applicable surface:

- `SKILL.md` for purpose, trigger precision, route, authority, outputs, and completion conditions.
- `references/`, personas, and agents for consumer, loading condition, overlap, contradictions, and stale commands.
- `scripts/` for deterministic ownership, schema and exit behavior, boundary cases, and whether prose promises more than the code proves.
- `assets/`, JSON, YAML, templates, and contracts for fields, versions, consumers, compatibility, and source/runtime ownership.
- tests and evaluations for positive controls, negative cases, independent judging, ruler integrity, and blind spots.
- notices and documentation for provenance, links, and protected obligations.

Small files are not exempt. A short route, contract, authorization, or test file may carry more decision weight than a large reference.

## Diagnose quality

Check only dimensions relevant to the Skill, and cite the evidence for each finding:

1. behavior completes the real task and a nearby valid case;
2. triggers do not misroute or omit supported cases;
3. required business, failure, and boundary cases are represented;
4. entry, references, scripts, contracts, tests, and runtime projections agree;
5. strong-model guidance preserves independent judgment and removes generic repetition;
6. context is loaded at the narrowest useful point;
7. authorization, privacy, evidence, mutation, and handoff claims stay within their proof;
8. deterministic facts belong to scripts, schemas, or tests; semantic adequacy stays with the model or owner;
9. a positive and an adversarial negative case can distinguish the proposed behavior.

Do not turn these dimensions into a score that can hide a critical authorization or correctness defect.

## Classify the change

Declare one primary goal before applying a budget gate:

- **Slimming** preserves the observed behavior and reduces the declared hot or total context measure.
- **Quality repair** fixes a reproduced correctness, routing, authorization, evidence, or maintainability defect. The smallest necessary growth is allowed when its reason, affected consumers, and verification are recorded. Seal without the slimming ratchet and report the growth.
- **Combined** must report both the quality result and the cost result separately.

If evidence is insufficient, keep the file or finding as `evidence_missing` and design the smallest discriminating probe. A static scan, self-review, or passing structure test does not prove semantic adequacy or field outcome.
