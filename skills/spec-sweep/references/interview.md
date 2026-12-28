# Sweep First-Run Interview (Interactive Only)

Loaded when `feedback_sources` is unconfigured or on `setup`/`reconfigure` (headless aborts with `first run requires interactive setup`). Ask **one question at a time** via the host's blocking question tool (numbered chat fallback only if unavailable/errored); always show defaults explicitly and capture exact user values.

## Steps

1. **Sources loop (complete Steps 1–3 per source before asking "Add another source?"):**
   - `type`: `slack` (channel ID `C0...`), `github-issues` (`owner/repo`), `email` (`email-experimental`, mailbox/folder hint).
   - `id`: unique short lowercase hyphenated handle (`slack-alpha`, `gh-issues`), `target`. At least one source required.
2. **Acknowledgment, close-out & standing approval (per source):**
   - `ack_action`: Slack emoji (default `eyes`), GitHub label (default `feedback:ack`), email none (skip).
   - `closeout_action`: Slack emoji (default `white_check_mark`), GitHub label (default `feedback:resolved`), email none (skip).
   - Standing approval (skip for email → `approved: false`): ask verbatim whether the sweep may apply `{{action names}}` on `{{source id}}` on **every future run without asking again** (`Yes` → `approved: true`; `No` → `approved: false`, read-only `ack_deferred`).
3. **Sensitive flag (per source):** default `sensitive: false`; `true` drops `body`/`quote` at state write time and withholds content from plan text.
4. **State location (`sweep_state_path`):** default repo-local durable `.spec-first/workflows/spec-sweep/<repo-slug>/state.yml` (never staged); optional machine-local durable path outside repo (never `/tmp`); explicit opt-in committed path `docs/feedback-sweep/state.yml`.
5. **Acknowledgment cap (`sweep_ack_cap`):** integer circuit breaker per source per run (default `25`).
6. **Shared branch & Git side-effect approvals (committed state only; repo-local/machine-local record all three approvals as `false`):**
   - Ask `sweep_shared_branch` (default `false`; `true` = push-gated repo-wide lease).
   - Disclose exact write set (`docs/plans/feedback-sweep-plan.md` + state path) and capture `sweep_commit_approved`.
   - If `sweep_shared_branch: true`, separately capture `sweep_branch_mutation_approved` (fetch/non-rewriting rebase) and `sweep_landing_approved` (push lease/final commits), noting either `false` fails closed before any write.
7. **Optional legacy import:** if user provides a legacy file, build `--source-map '{"<legacy-id>":"<config-source-id>"}'` and run:
   ```bash
   SKILL_DIR="<absolute path of this skill's directory>"
   bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/sweep-state.py" import-legacy --state <sweep_state_path> --file <legacy-path> --source-map '<json>'
   ```
   Report `cursors_imported` and `items_imported`.
8. **Write config:** merge `feedback_sources`, `sweep_state_path`, `sweep_ack_cap`, `sweep_lease_ttl_minutes: 60`, `sweep_shared_branch`, `sweep_commit_approved`, `sweep_branch_mutation_approved`, `sweep_landing_approved` into `<repo-root>/.spec-first/config.local.yaml` preserving all unrelated keys (offer `.gitignore` entry if missing); show resulting section and offer one round of edits.
9. **Schedule offer:** on-demand vs. recurring (hand off to host `schedule` helper or platform cron/CI; registered command MUST include `mode:headless`). End interview and proceed to Phase 2.
