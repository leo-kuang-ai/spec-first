# CLI / DevTool Surface Template

Compose with `00-generic.md` (machine contract in `references/prd-output-template.md`). Direct human questions to the current user only.

## Tool Profile, Commands, And Mutation Boundary

- **Profile:** Tool type (`CLI/script/workflow/agent command/runtime projection`), target users (`Dev/Reviewer/CI/Local agent`), public entrypoints, supported OS/host environments (per official registry/contract), side effects (`Read-only/Write/Delete/Host config/External`), consumers (`Human/Shell/CI/Workflow/Parser`).
- **Command semantics (no parser-library HOW):** Entry, flags/config, defaults, requiredness, invalid-value behavior, precedence (`CLI > env > config`), interactive vs non-interactive modes, exit codes.
- **Preview / mutation boundary:** Preview-first writes must never silently mutate; clearly bound deletion, overwrite, host runtime changes, and recovery.

| Action | Default | Preview | Confirm point | Side effects | Recovery |
| --- | --- | --- | --- | --- | --- |

## Output Contract, Errors, Multi-Host Projection, And Upgrade

- **Outputs (`stdout` human/JSON/NDJSON, `stderr` error/warn/degraded, `artifact` path/schema/freshness, `exit code` 0/non-zero):** Required fields, consumer, stability/versioning; distinguish `advisory`, `confirmed`, `generated`, `degraded` (transcript claims != outcome evidence).
- **Failure & degradation:** Define visible result, `reason_code`, continue/stop, recovery, and residual state for missing dependency, insufficient permission, partial write, config conflict, and provider unavailability; disclose unenforced gates honestly.
- **Multi-host runtime projection:** For `spec-first`, verify supported hosts via `getSupportedPlatforms()` (currently Claude, Codex, Cursor, Kiro, Qoder, OpenCode, ZCode, Pi, Google Antigravity CLI (`agy`), and DeepSeek Harness (`dsh`)); validate only impacted hosts and shared surfaces. Source-first: edit canonical source/generators, project via `spec-first init`, never hand-edit generated mirrors.
- **Upgrade / compatibility:** Define migration, warning, failure, and rollback for legacy config, commands, artifacts, runtime, and unsupported platforms.

## CLI/DevTool Supplemental Acceptance & Open Candidates

- Verify default/explicit/invalid/mutually-exclusive flags; preview-vs-apply consistency; reliable consumer parsing of stdout/stderr/JSON/exit codes; clean recovery on partial failure; target-host projection checks distinguishing generation, host loading, and task execution.
- Promote only public entrypoint, default, side-effect, output-contract, compatibility, or recovery gaps to canonical `Outstanding Questions` (module splits/libs -> `spec-plan`).
