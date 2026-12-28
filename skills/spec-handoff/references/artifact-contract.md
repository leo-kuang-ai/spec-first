# Spec Handoff Artifact Contract

Load for `create`. Default managed directory: `.spec-first/workflows/spec-handoff/<workspace-slug>/` (repo-local ignored continuity storage; note machine-local limit if cross-machine transfer is needed). Files use UTC timestamp + slug + unique suffix (`handoff-artifact.cjs` enforces non-overwrite, symlink rejection, private POSIX modes, containment, and SHA-256 receipt; LLM owns semantic accuracy and secret redaction).

## Payload & Frontmatter Schema (`spec-handoff/v1`)

Required payload keys to `handoff-artifact.cjs write`:
`title`, `summary`, `keywords` (`string[]`), `cwd`, `resume_focus`, `source_refs` (`string[]`), `freshness` (`string[]`), `limitations` (`string[]`), `sections` (`[{ heading, body }]`), plus optional `repository`, `branch`, `head`, `worktree_path`.

Serialized YAML frontmatter uses flat JSON-compatible keys matching `artifact_contract: "spec-handoff/v1"` + `created_at` (ISO-8601 UTC) — **never** add mutable lifecycle fields (`status`, `consumed`, `completed`). Discovery reads at most 64 lines / 16 KiB frontmatter (`indexed: false` otherwise) and returns `indexed`, `mtime_ms`, `score`, `searched_root`, `scanned_entries`, `scan_truncated` (repo-relative for managed root, machine-local absolute for `--source-dir`).

Body covers only relevant sections (objective, completed work grounded in real files/logs/tests, constraints/rejected paths, current source/worktree state, open work/blockers, and next focus), redacting all secrets, PII, raw provider outputs, and hidden prompts.
