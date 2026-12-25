# 3.5c Premise-Dependency Chain Linking

Cold-path synthesis reference (runs after 3.5b, before 3.6). Load ONLY when any P0/P1 `manual` finding has a framing-level section AND a premise-challenge signal.

## 1. Identify Roots

Candidate root requires ALL: `P0`/`P1`, `autofix_class: manual`, framing-level `section` (Problem Frame, Summary, Overview, Why, Motivation, Goals, Background, Context, Rationale) OR explicitly questioning whether a named component should exist, AND shape/substring match in `title` or `why_it_matters` (`premise unsupported`, `justification missing`/`no justification`, `do-nothing baseline`/`baseline not evaluated`, `is X justified`/`justification for X`, `unsupported by evidence`/`lacks evidence`, `right approach`, or `does X need to exist`/`should X be built`/`is X necessary`).

- **Peer vs nested:** symmetric test — if root A's fix moots root B, B becomes a dependent of A (surviving root is the subsuming one, NOT higher confidence). If > 3 roots match, re-verify criteria without silently dropping valid roots. Zero roots -> skip.

## 2. Identify Dependents & Independence Safeguard

Link a remaining finding to a root ONLY when the root challenges a named component's premise, the candidate modifies/constrains that same component, AND rejecting (Skip/Defer) the root dissolves the candidate's concern.

**Do NOT link (default unlinked when uncertain):**
- Operational obligations existing regardless of root (rollback, error handling, tests).
- Findings backed by independent codebase/framework/production evidence.
- `safe_auto` findings (one clear fix applies regardless).

## 3. Annotate & Report

Annotate dependents with `depends_on: <root_id>` (`section + normalized title`) and roots with `dependents: [<ids>]` (cap 6/root by severity, desc confidence, doc order; overflow stays unlinked). Never change severity, confidence, or `autofix_class`.

Emit Coverage footnote `Chains: N root(s) with M dependents` when `N > 0` (`M` = total linked dependents). Linked dependents render ONLY nested under their root (never at their own severity slot) while counting once in Coverage.
