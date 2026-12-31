# Target Profiles

Read only when host metadata, invocation, or packaging changes delivery (conditional evidence, not portable contract).

- **Portable floor:** `SKILL.md` with kebab-case `name` + `description` (trigger + boundaries); explicit package resource refs only; retain unknown extension fields; unsupported legal YAML returns `incomplete` (not `fail`).
- **Codex profile** (`https://developers.openai.com/codex/skills`, checked `2026-07-12`, local `skills/spec-write-skill/agents/openai.yaml`): supports `policy: { allow_implicit_invocation: false }` (invocation gate only, not execution safety; revalidate on Codex metadata/projection schema changes).
- **Other hosts (Claude/Cursor/Kiro/Qoder/OpenCode/ZCode/Pi/AGY):** add deltas only with direct source/official-doc/packaging evidence; otherwise keep a single portable package (`target: degraded`), ignore Codex sidecar on non-Codex hosts, and never invent adapters/sidecars. Record target, source, `checked_at`, fields, verification, limitations, and invalidation for any new rule.
- **Target payload smoke:** after direct target evidence matches and staging prepares a temp payload dir, run:
  ```bash
  node "$SKILL_DIR/scripts/inspect-context.cjs" --payload-smoke <temp-payload-dir> --runtime-file-set <runtime-file-set.json> --json
  ```
  Requires bidirectional closure with `expected_sha256` (`not-ready` on missing declaration, drift, `evals/`, reports, repo-local docs, or secrets; `degraded` on dynamic deps; never executes payload or proves cross-host parity).
