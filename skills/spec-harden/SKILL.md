---
name: spec-harden
description: "Optimize an existing Skill or agent prompt against real tasks. Diagnose behavior, streamline context, or refactor with regression probes. Use for a read-only improvement plan or verified changes to existing source. Route new packages and bug fixes to their owners."
argument-hint: "[mode:plan | mode:apply | audit-gen] [target:<pct>] [scope:<paths> | mistake:<class>]"
---

<!-- Adapted from backnotprop/pstack@f9979ee under MIT License. See co-located THIRD_PARTY_NOTICES.md. -->

# Optimize an existing Skill or agent prompt

Start with 1 real task, consumer and authorized source. Audits read [Diagnosis](references/quality-diagnosis.md); establish purpose, triggers, evidence. Compare what reached the consumer with what they needed. Protect routing, facts, authorization, evidence & handoff. Prefer correct completion, then fewer reads, retries and maintenance sites.

## Scope

- `mode:plan` (default) is read-only. In chat give evidence, a change or `no-change`, expected benefit, budget fit, a counterexample and next check. Respect supplied-material limits. Mark unknowns. Give commands on request.
- `mode:apply` carries authorized local edits through verification and delivery. Use available equivalents. Pause only affected actions for missing critical inputs or authority, including dispatch, spend, external writes, commits, release or exceptions. Never edit generated mirrors.
- `audit-gen` emits a file ledger and ranks anchored/large files by failure, impact and frequency. Review small decision files. Bare-model passes need retest.

Set `HARDEN_IR` to `<this-skill-dir>/scripts/harden-ir.cjs`. In `mode:plan`, omit `--json` (summary only): `node "$HARDEN_IR" scan --repo <dir> --scope <paths>` (comma-separated, add `--routes <contract.json>` when available). For one direct agent replace `--scope <paths>` and routes with `--prompt <repo-relative-file>`, and inspect its caller and return contract. Run `audit-gen` with package scope.

## Decide what to change

Trace the decision from trigger to consumed artifact. Check current behavior and a nearby valid case. Keep historical failures as regressions. If already correct, seek a separate measured opportunity or retain it. For missing evidence propose the smallest discriminating probe.

- Delete decision-neutral repetition. Merge rules at their owner. Replace prescribed steps with outcomes and real stop conditions. Move rare guidance behind a one-hop trigger and count extra retrieval.
- Move recurring deterministic errors to schema or lint with red/green tests. Keep semantic judgment and first-pass facts. Rewrite before adding. Add only facts whose absence explains a reproduced failure.
- `[CODE]` needs enforcing code and tests. `[EVAL]` needs an independent probe run rejecting a bad variant and accepting a close positive. Protect untested `[BLIND]` behavior from deletion.

## Deliver
Fix the goal and project budget before drafting. Compare hot bytes and estimated tokens including linked files. If either grows, rework or keep the original. Without tools flag uncertain fit. Report percentage gaps only for explicit targets. CLI default 70% is informational.

For execution, routes, commands or exceptions read [Verification and sealing](references/verification-and-sealing.md). Stay read-only if unavailable. Save the full original `scan --json` outside the tree. Stage there and run `preflight` before costly probes. Protect working behavior with `bench`. Test predeclared failures separately on both versions. Require all checks on the same candidate. Recheck after repair.

Rehearse sealing in the copy. Check concurrent edits before applying. Run `verify --tier 0 --baseline ... --bench-receipt ... --ratchet --json` for slimming, omit `--ratchet` for a documented quality repair, and run project checks. On failure restore only this run's still-matching changes. Preserve conflicts and recovery evidence.

Report probe counts, quality, verdict, `tier_changes`, `degraded`, blind spots, measured `context_efficiency` and adoption separately. Missing cost blocks a required cost claim. A justified `no-change` completes an audit. Keep unmet goals open. Claim delivery only with matching evidence and successful sealing and checks.
