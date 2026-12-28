# Authoring Method

Loaded for owner-blocked, Tier A apply, or full apply (`target-profiles.md` owns host deltas, `project-profiles.md` owns governance, `delivery-gates.md` owns validation).

## Qualification, Source & Effect Resolution

Author a Skill only when >=1 holds: recurring job, near-neighbor prone to misrouting, deterministic script/ref reduces repeat errors, or portability/governance/ownership boundary is needed (default: no Skill for one-offs, translation, standard code review/debug/plan/work, or third-party install—route install directly to installer unless explicit read-only readiness check requested).

Before authoring, establish: one-sentence recurring job, real inputs/outputs, >=1 positive + >=1 negative/near-neighbor example, `base_operation` (`create|revise`), `effect` (`apply|validate-only`), `modifier` (`migrate|audit-remediation|none`), target repo/Skill root/canonical owner, `mutation_authorization` (`ready|preview-only|blocked`), and first verification target. Consolidate only design/permission/irreversible-impact questions into one round.

Resolve target in order: (1) user-supplied skill dir → (2) matching project-owned source in current repo → (3) canonical Skill root in project rules → (4) `preview-only` candidate preview if ambiguous within one repo, or `layer_result=blocked-source-owner` (empty would-change/commands, zero mutation) if cross-repo, multi-owner, repo-external, or generated-only. `validate-only` never upgrades to `apply`; `migrate` applies only to trusted same-repo sources (third-party/cross-repo = readiness only). Inventory existing packages via bundled no-follow validator without dumping full text/secrets into context.

## Portable Authoring Core

- **Description as trigger contract:** sentence 1 names the distinctive mechanism front-loaded with trigger words; "Use when…" uses observable work states; route sibling jobs as `"Use <sibling> for <job>"` (keep `"Not for"` only on overlapping words); never stuff quoted utterances/`/name` aliases into model-invoked descriptions or use `<placeholder>` (use natural language or `{placeholder}`).
- **Branch-first hierarchy:** `SKILL.md` (shared spine/boundaries/defaults), `references/` (branch-triggered long rules/schemas), `scripts/` (deterministic testable logic), `assets/` (output media), `evals/` (maintainer-only). Every pointer states read trigger + supported judgment; if the normal path reads all references, fix the split. One owner per concept.
- **Match freedom to failure cost:** principles for open semantics, parametric templates for preferred paths, narrow scripts/hard gates for high-cost mechanical checks. Load `behavior-contract-design.md` when prose/persona/few-shot/output-contract/agent-loop is primary. Every write/shell/network/delegate/handoff step needs a done signal and failure behavior.
- **Same-repo migration dispositions:** `preserve`, `translate`, `drop-with-reason`, `manual-decision` (unknown files default to `preserve`/`manual-decision`).
- **Anti-patterns to avoid:** `one-off-vs-reusable`, `audit-not-authoring`, `external-import-mutation`, `runtime-mirror-patch`, `project-profile-leak`, `target-profile-leak`, `weak-context-pointer`, `vague-completion-criterion`, `fixture-as-behavior-proof`, `leading-word-no-op`, `adjective-persona`, `flat-must-wall`, `example-without-boundary`, `self-check-as-evidence`, `fixed-tool-quota`.

## Size Restructure Checkpoints

Keep plain sentences (one idea per sentence—never fuse clauses or drop articles just for bytes; move coherent blocks to references or cut real redundancy). Before rewriting:
1. Audit frontmatter as an always-loaded contract and read public product docs before changing behavior.
2. Run existing contract tests and audit each verbatim pin by the failure it protects: keep incident-backed load-time rules in the body; check artifact invariants across reachable body+refs; treat removed concrete command/failure shapes as behavior changes requiring behavioral eval if literal hosts rely on them.
3. Let nothing compete with an exclusion (subordinate examples, put qualifications before exclusions, delegate alternatives to their owner).
4. After relocating blocks verbatim, remove duplicates from references still owned by the body, reread moved rules against new neighbors for precondition drift, and delete orphaned references. If shared mandatory blocks exceed a ceiling, disclose the floor rather than stripping safety rules.
