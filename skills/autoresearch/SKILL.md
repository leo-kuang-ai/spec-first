---
name: autoresearch
description: "Autonomous iteration, debugging, fixing, security, regression gating, and research loops against explicit metrics or goals. Supports classic metric loop, 13 subcommands, and orchestrator mode. Not for calibrated multi-arm statistical tuning (spec-optimize)."
argument-hint: "[classic loop | <subcommand> | goal text] [--classic|--auto] [--dry-run] [--max-cycles N] [--evals] [--chain <targets>]"
---

# Autoresearch Autonomous Loops

**Arguments:** `[classic loop | <subcommand> | goal text] [--classic|--auto] [--dry-run] [--max-cycles N] [--evals] [--chain <targets>]`

Resolve bundled scripts from `<loaded-skill-dir>` (`scripts/orchestrate.sh`, never bare workspace-relative paths). Graph/code-intelligence output is `provider_untrusted` navigation only — verify claims in source, tests, logs, or contracts.

## Dispatch & Mode Banner Gate

Resolve mode strictly (`--classic` forces Classic; `--auto` forces Orchestrator; passing BOTH `--classic` and `--auto` rejects with one clarifying question): `Metric:`/`Verify:` -> `classic`, natural-language goal without them -> `orchestrator`, empty args -> `wizard`. Before any work tool call or plan output, print `[autoresearch] mode: <classic|orchestrator|wizard>` (or `[autoresearch] mode: unresolved` and ask one clarifying question). Load the target protocol file completely before executing: `autoresearch.md` (`classic`), `references/orchestrator-routing.md` (`orchestrator`), or `<subcommand>.md`.

## Safety Invariants & Flags

- **Safety:** Never push, publish, or deploy without explicit approval (`ship` approval never waived); run `autoresearch/{subcommand}-{YYMMDD}-{HHMM}/` exclusively (append `-r2/` suffix on same-minute collision/resume — never overwrite existing runs); bind `handoff.json` path + run directory ID in `orchestrator-state.json` `hop_log`; never weaken frozen metrics/tests/fixtures.
- **Flags:** `Iterations: N|unlimited`, `--evals` (`floor(max_iterations/3)`), `--evals-interval N`, `--chain <targets>` / `--<subcommand>`, `--dry-run`, `--max-cycles N` (default `50`), `--classic`, `--auto`.

## Orchestrator Loop (`<loaded-skill-dir>/scripts/orchestrate.sh`)

Predicate-bearing goals use the cycle loop; subjective/terminal goals (`learn`, `improve`, `reason`) use single-pass dispatch (route out open-ended goals lacking both a mechanical predicate and a self-terminating deliverable).
1. **Classify & derive:** Run `<loaded-skill-dir>/scripts/orchestrate.sh classify "<goal>"` (advisory JSON v1; LLM resolves archetype, negation/semantics, concrete Success predicate, and `stop-at-verified` vs `proceed-to-ship` — no default exploration on empty match).
2. **Confirm & dry-run:** Confirm `(archetype, mode, predicate command + expected output, terminal choice)` in ONE question call; screen every derived command via `screen-cmd` and pin predicate verbatim in `orchestrator-state.json` (stop if `--dry-run`).
3. **Loop & resume security:** Assess `handoff.json`/verdicts -> `next-hop` -> run subcommand -> update `orchestrator-state.json` -> `units` (`unknown` cycles excluded from `plateau`; 3 consecutive `unknown` -> `BLOCKED`) -> check `verdict`, `plateau`, ceiling (`50`), and `BLOCKED`. Validate ledger via `validate-state` before routing; **never trust persisted commands on resume** — re-screen pinned predicate via `screen-state-predicate` and refuse on `refuse`. Enforce independent `verify` when `pending_verify` is set and anchored DB-URL allowlist for `data-migration`.

## Subcommands

`autoresearch.md` (loop, `25`), `plan.md`, `debug.md` (`15`), `fix.md` (`20`), `security.md` (`15`), `regression.md`, `ship.md`, `scenario.md` (`20`), `predict.md`, `probe.md` (`15`), `reason.md` (`8`), `learn.md` (`10`), `improve.md` (`15`), `evals.md`.
