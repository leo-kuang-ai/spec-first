# Candidate Enhancement

### Phase 2.46: Optional Candidate Enhancement

Full interactive runs may apply problem-specific read-only review prompts to the private candidate before promotion (Headless and Lightweight skip this phase). Dispatch generic read-only reviewers ONLY when Dispatch Authorization Boundary is satisfied; otherwise run inline/serially and label non-independent.

- `performance_issue` → `references/agents/performance-oracle.md`
- `security_issue` → `references/agents/security-sentinel.md`
- `database_issue` → `references/agents/data-integrity-guardian.md`
- Code-heavy issues → read-only simplification check on code examples/claims (speculative abstractions, redundant wrappers, dead branches, just-in-case params; never invoke `spec-code-review mode:simplify` or mutate product code here).
- Additional optional local prompts: `references/agents/pattern-recognition-specialist.md` (anti-patterns/recurring classes), `references/agents/best-practices-researcher.md` (industry practices), `references/agents/framework-docs-researcher.md` (versioned framework docs).

Apply accepted edits ONLY to `<private-scratch-dir>/learning-candidate.md` or `<private-scratch-dir>/concepts-candidate.md`, then rerun frontmatter/claims checks and semantic grounding on affected claims. No optional reviewer may edit durable targets or run post-publication toward promotion.
