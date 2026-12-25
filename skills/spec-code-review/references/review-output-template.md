# Default Review Report

Human report template only (shared finalized result, requested language). Start with `## Code Review Results` leading with verdict and main consequence; use `###` headings, short paragraphs/compact tables, escape `|` as `\|`, use `->` arrows, omit box drawing, middots, dividers, time estimates, and diff dumps. Load `references/review-output-examples.md` only if a worked layout is needed.

## Section Order

1. **Scope & intent:** target, staged delta, intent, mode, authority, actual reviewers, triggers (`high_fanin_files`, `one_way_door_flags`, `cross_layer_seam`, `supply_chain_or_release`), limits (name peers only when evidenced).
2. **Applied** (when fixes verified): one row per `#` (location, fix, reviewer, checks, uncertainty, commit status).
3. **Triage Groups** (when present): group, remaining `#`, context, preferred resolution, why, open decisions (intersect with actual queue; confers no authority).
4. **Findings** (P0–P3; omit empty levels; exclude applied): `#`, `file:line`, trigger, expected vs observed effect, evidence, response/decision, reviewer, integer confidence, validation status, regression check. Separate direct vs conditional impact; label unresolved/missing evidence.
5. **Requirements completeness** (when plan available): active scope (`selected-task` for task mode), plan source, per-requirement status, intentional omissions.
6. **Pre-existing & advisory** (when produced): Pre-existing (`H1` labels, no confidence column), **Learnings & Past Solutions** (sources), **Agent-Native Gaps**, **Deployment Notes** (checks, SQL, rollback, monitoring).
7. **Coverage:** behavior checks, consumers, exclusions, unread ranges, dispatch failures, independence, suppressions/demotions, validation counts, gaps, risks, graph/fan-in degradation, `reviewability_warning`, test limits, reconciled preliminary/applied counts, deletion surface, Stage 5d checks/summary ref/closeout (or none ran).
8. **Verdict:** `---` then closing blockquote (`Ready to merge` | `Ready with fixes` | `Not ready`), decisive reason, priority order (distinguish coverage gap from defect).
9. **Actionable Findings:** self-contained index of remaining validated queue (`#`, severity, `file:line`, title, response type, `autofix_class`, suggested-fix flag, confidence; or `Actionable findings: none.`) + artifact path or limit. Navigational only.
