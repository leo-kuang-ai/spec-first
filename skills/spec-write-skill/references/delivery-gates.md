# Delivery Gates

Loaded for `validate-only`, pre-write validation, readiness checks, or risk-triggered signals. Missing checks report `not-run`/degraded—never forge readiness.

## Base Mechanical Gate & Trusted Validator Boundary

Resolve `SKILL_DIR` from the loaded `SKILL.md` (never rely on host env vars) and run:
```bash
node "$SKILL_DIR/scripts/validate-skill.cjs" <skill-dir> --json
```
Exit `0` (`pass`) = no blocking mechanical findings (not semantic readiness); `1` (`fail`) = invalid; `2` (`incomplete`) = unreadable/budget-exceeded/unsupported YAML.
- **Trusted validators only:** bundled `scripts/validate-skill.cjs`, fixed-provenance official tools, or explicitly trust-reviewed user-authorized tools. Never execute a target package's own `quick_validate.py`, `validate.sh`, scripts, or hooks (`not_checked_with_reason`).
- **Apply preview gate:** run `validate-authoring-preview.cjs` (`supporting: true` for authorized repo-level tests/docs/CHANGELOG inside `authorized_root`; never widen `canonical_source_root`), enforce atomic conditional patch primitive, and verify per-path post-write hashes.

## Risk-Triggered Evidence & Eval Categories

- **Risk checks:** route/description changes → positive/negative/near-neighbor fixtures + fresh-source sample; prose/persona/loop → `good/bad/why` + failure-mode fresh-source samples; added/moved refs → clear pointers + validator pass; new scripts → syntax/unit tests + no secret reads/root escape; external packages → `validate-only`, no-follow, zero execution; same-repo migration → per-file dispositions + realpath containment; target metadata → `target-profiles.md`; project governance → `project-profiles.md`; high-privilege/network/irreversible → explicit-only, least privilege, redaction, rollback; distributable package → target payload smoke (no runtime `evals/`/reports dependency).
- **Eval evidence labels (report honestly):** `not_run`, `structural-only`, `fresh-semantic`, `comparative`, `field-outcome`.
- **Five-axis readiness (report separately, never blend into one score):** `portable`, `target`, `project`, `semantic`, `mutation` (`ready | degraded | not-ready | not-applicable` + evidence/constraints).

## Spec-First Closeout & Envelope

In `spec-first`: edit canonical source (`skills/`, governance, templates, tests, docs, `CHANGELOG.md`); regenerate catalog via `npm run docs:runtime-catalog`; rebuild host runtimes only via `spec-first init` (never hand-edit `.claude/`, `.codex/`, `.agents/skills/`, `.agents/spec-first/agy/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/`, `opencode.json`/`opencode.jsonc`, `.zcode/`, `.pi/`, `.dsh/`); run focused Jest, `npm run lint:skill-entrypoints`, and `git diff --check`. Closeout envelope: `base_operation`, `effect`, `modifier`, `layer_result`, owner, `changed_surfaces`/unmodified, `deterministic_checks`, `eval_adequacy`, 5-axis readiness, catalog/runtime status, `not_checked_with_reason`, residual risks & next steps.
