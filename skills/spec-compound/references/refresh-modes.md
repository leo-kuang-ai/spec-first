# Refresh Modes, Authority, and Bootstrap

## Mode Detection & Authority Split

Check invocation arguments for exact token `mode:non-interactive` (or deprecated alias `mode:headless`); strip only that token, preserving remaining scope text verbatim. Always record independent authority facts before writing or running Git actions:
```yaml
mutation_authorization: authorized | missing
commit_authorization: authorized | missing
landing_authorization: authorized | missing
```
A refresh request grants bounded local document writes only; `mode:headless`, clean trees, feature branches, or successful edits never grant `commit_authorization` or `landing_authorization`.

- **Interactive (default):** Ask one focused question at a time via the host's blocking question tool when classification is ambiguous, deleting non-auto-delete targets, canonical consolidation target is unclear, or drafting replacements.
- **Headless (`mode:non-interactive` / `mode:headless`):** Skip all user questions. Process every doc in scope (or exit early if a supplied hint misses — see `references/refresh-scope.md`). Prepare unambiguous `Update`, `Consolidate`, `Replace`, stale-marker removal (`Keep`), evidenced `status: stale` markers, and gated auto-`Delete`. Without `mutation_authorization`, output recommendations only. Keep worth-audit items (`references/refresh-worth-audit.md`) strictly `recommended-only`, splits `recommend-only`, and uncertain claims preserved with verification gaps. In JSON mode, `status` must contain only `"partial" | "applied" | "recommended-only"`.

## Standalone `CONCEPTS.md` Bootstrap

An explicit `"create CONCEPTS.md"` or repo-wide glossary bootstrap request runs standalone: skip learning discovery/classification, follow `references/concepts-vocabulary.md` (**Seed goal** / **Scope of a seed**), preserve useful existing entries, and publish via `references/refresh-publication.md` before `references/refresh-discoverability.md` and report (no learning frontmatter added; leave uncommitted unless `commit_authorization: authorized`). In non-interactive mode, ambiguity over artifact vs scope stays `recommended-only` without widening to a learning sweep.
