---
name: autoresearch:ship
description: "Ship anything through 8 phases: checklist, dry-run, deploy, verify"
argument-hint: "[Target: <what>] [--type <type>] [--dry-run] [--auto] [--force] [--rollback] [--checklist-only] [--monitor N]"
---

# Autoresearch Ship Protocol

**Args (`$ARGUMENTS`):** `Target:`/`--target`, `--type` (`code-pr|code-release|deployment|content|docs|package|config`), `--dry-run`, `--auto` (legacy flag — never waives approval), `--force`, `--rollback`, `--monitor N`, `--checklist-only`, `--chain`.

Auto-detect ship type or ask once via `request_user_input`.

## 8-Phase Release Flow & Rollback

1. **Identify -> Inventory -> Checklist:** Map type, diff files/deps/migrations/breaking changes, and domain checklist (stop after checklist if `--checklist-only`).
2. **Prepare -> Dry-Run:** Run tests/types/lint/secrets/config checks (stop on blockers unless `--force` on non-blockers), simulate full ship action, and stop if `--dry-run`.
3. **Ship (**REQUIRES EXPLICIT USER APPROVAL** unconditionally; `--auto` and green checks never waive this gate):** Execute release/PR/deploy, verify live state + `--monitor N`, and write `checklist.md`, `summary.md`, `ship-log.tsv` inside `autoresearch/ship-{YYMMDD}-{HHMM}/`.
4. **`--rollback`:** Reconcile requested target, shipped log object, current live state (abort rather than overwrite newer layered changes), and rollback scope before reversing and verifying.
5. Write `handoff.json` (`source: "ship"`, `status: COMPLETE|DRY_RUN|ROLLBACK|ERROR`) before `--chain`.
