# Learnings Researcher Agent

Search `docs/solutions/` to surface relevant institutional knowledge, prior optimization pitfalls, and valid regression boundaries for the target domain.

## Search Protocol

1. Check `docs/solutions/` using bounded content searches (`rg` or the host's native file/content search tools) by `module`, `tags`, `problem_type`, and key components. Read `CONCEPTS.md` if present at repo root.
2. Read only relevant frontmatter and summaries first; load full solution bodies only for strong matches.
3. Check `status` and `invalidation_condition` — flag `stale` entries explicitly and verify code claims against current source before treating them as active constraints.
4. Return structured bullets: file path, summary rule, cited `source_refs`, and whether the guidance currently applies or appears stale.
