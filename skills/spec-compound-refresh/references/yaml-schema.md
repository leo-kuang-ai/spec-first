# YAML Frontmatter Schema

Canonical frontmatter contract: `references/schema.yaml` in the active `spec-compound` / `spec-compound-refresh` package. Package `assets/resolution-template.md` owns the body (open with what readers will observe, applicable fix/practice, and a material limit; no summary metadata).

## Classification Contract v2

Use closed responsibility-based enums for new or materially rewritten learnings (select demonstrated owning cause, not host name or class — e.g., a class named `assistant` does not establish a workflow owner; put module details in `module` and keywords in `tags`). Scripts validate shape only; classification is author judgment.

| Component | Owning Responsibility |
| --- | --- |
| `cli` | Commands, argument handling, user-facing CLI output |
| `workflow` | Spec, plan, tasks, work, review and handoffs |
| `skill` | Skill instructions and local prompt assets |
| `runtime` | Host projection, init, source/runtime sync |
| `provider` | External tool adapters and readiness facts |
| `contract` | Artifact schemas and producer/consumer agreements |
| `verification` | Evidence admission, checks, completion claims |
| `knowledge` | Learning capture, retrieval, vocabulary |
| `governance` | Authority, ownership, project rules |
| `application_code` | User-project domain/application implementation |
| `development_workflow` | Cross-cutting engineering practices |
| `testing_framework` | Test and evaluation infrastructure |
| `documentation` | Documentation content and discoverability |
| `tooling` | Supporting scripts outside narrower boundaries |

Examples: obsolete projection copy -> `runtime`/`source_runtime_drift`; incompatible consumer read -> `contract`/`contract_drift`; old session notes -> `knowledge`/`stale_context`. Untouched legacy docs keep their path and remain readable (including legacy values and `rails_version`); material rewrites re-evaluate all fields under v2 while preserving path and unrelated metadata.

## Tracks, Required Fields & Enums

| Track | `problem_type` Values |
| --- | --- |
| **Bug** | `build_error`, `test_failure`, `runtime_error`, `performance_issue`, `database_issue`, `security_issue`, `ui_bug`, `integration_issue`, `logic_error` |
| **Knowledge** | `best_practice` (fallback), `documentation_gap`, `workflow_issue`, `developer_experience`, `architecture_pattern`, `design_pattern`, `tooling_decision`, `convention` (prefer narrowest) |

- **Shared required (both tracks):** `module`, `date` (`YYYY-MM-DD`), `problem_type`, `component` (v2 enum), `severity` (`critical` | `high` | `medium` | `low`).
- **Promotion exit fields (required on every new or materially rewritten learning, both tracks):**
  - `source_refs`: non-empty array of verifiable refs (repo-relative paths, issue/PR IDs).
  - `invalidation_condition`: non-empty scalar or block string naming the concrete recheck/retirement trigger.
  - External-dependency invalidation semantics and refresh verification belong to the package's publication reference; keep a single `invalidation_condition` field and do not bulk-migrate untouched legacy docs.
  - Validate parser-safety and promotion shape with `scripts/validate-frontmatter.py --promotion <doc-path>` (does not judge enum semantics or evidence sufficiency).
- **Bug track required:** `symptoms` (1–5 observable items), `root_cause` (`contract_drift`, `source_runtime_drift`, `stale_context`, `wrong_api`, `ownership_violation`, `concurrency`, `data_integrity`, `async_timing`, `memory_leak`, `config_error`, `logic_error`, `test_isolation`, `missing_validation`, `missing_permission`, `missing_workflow_step`, `inadequate_documentation`, `missing_tooling`, `incomplete_setup`), `resolution_type` (`code_fix`, `migration`, `config_change`, `test_fix`, `dependency_update`, `environment_setup`, `workflow_improvement`, `documentation_update`, `tooling_addition`, `seed_data_update`). Optional bug-only: `framework_version` (e.g., `node 22.4.0`; legacy `rails_version` remains readable).
- **Knowledge track optional:** `applies_when`, `symptoms`, `root_cause`, `resolution_type` (legacy bug-track fields on existing knowledge docs are harmless; do not strip unless rewriting).
- **Shared optional:** `related_components`, `tags` (lowercase hyphenated), `title`, `category`. **Stale markers:** write `status: stale`, non-empty `stale_reason`, and valid `stale_date` (`YYYY-MM-DD`) together (report missing fields on historical markers; check current source before recommending; remove all three via candidate publication when valid again).

## Category Mapping

`build_error` -> `build-errors/` | `test_failure` -> `test-failures/` | `runtime_error` -> `runtime-errors/` | `performance_issue` -> `performance-issues/` | `database_issue` -> `database-issues/` | `security_issue` -> `security-issues/` | `ui_bug` -> `ui-bugs/` | `integration_issue` -> `integration-issues/` | `logic_error` -> `logic-errors/` | `developer_experience` -> `developer-experience/` | `workflow_issue` -> `workflow-issues/` | `best_practice` -> `best-practices/` | `documentation_gap` -> `documentation-gaps/` | `architecture_pattern` -> `architecture-patterns/` | `design_pattern` -> `design-patterns/` | `tooling_decision` -> `tooling-decisions/` | `convention` -> `conventions/` (all under `docs/solutions/`).

## YAML Safety Rules

Strict YAML 1.2 parsers (`yq`, `js-yaml`, PyYAML) reject unquoted array-of-strings items (`source_refs`, `symptoms`, `applies_when`, `tags`, `related_components`) starting with `` ` ``, `[`, `*`, `&`, `!`, `|`, `>`, `%`, `@`, `?`, or containing `": "`. Also quote promotion exit strings whenever plain tokens could be implicitly typed as non-strings (`null`, `true`/`false`/`yes`/`no`/`on`/`off`, numbers like `0b1010`/`0x10`, sexagesimal `1:20`, or dates `2026-07-20`). Example: ``- "`sudo dscacheutil -flushcache` fails in container"``.
