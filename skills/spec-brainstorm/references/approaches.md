### Phase 2: Explore Approaches

Before generating approaches, recheck any explicit model choice against latest live user instruction → caller context → supported host defaults (intake observations are pending; product prose mentioning a model is not a model directive; pipeline mode preserves caller intent). Use only supported authorized capabilities; disclose requested vs. actual model + fallback reason when unmet (must-use constraints stay unresolved unless fallback was authorized; never claim served models without evidence or honor foreign config keys).

- If multiple plausible directions remain, propose **2–3 concrete approaches**; if one is clearly best, state it directly without a menu.
- Include at least one non-obvious angle (inversion, constraint removal, or cross-domain analogy) and sharpen against the grounding dossier (drop generic listicle options).
- **Present all approaches before stating your recommendation** so options aren't prematurely anchored.
- Use conversation-native visuals (table, numbered states, ASCII wireframe) when approach differences are spatial/behavioral.
- Optionally include one deliberately higher-upside challenger option (compounding value without disproportionate carrying cost) when not already over-scoped.
- **Granularity:** product-tier options differ on *what* is built (shape, actors, positioning); feature-tier options differ on mechanism-level distinctions and product tradeoffs—NEVER implementation specifics (columns, tables, file paths, classes, JSON shapes, method names).
- For each approach state: 2–3 sentence description, pros/cons, key risks/unknowns, best-suited conditions. After presenting all, state your recommendation and why (prefer lower carrying cost; keep low-cost polish; note reuse / extend / net-new when relevant).

### Phase 2.5: Synthesis Summary

For Standard/Deep behavioral work, first run the relevance-driven scenario pass in `references/product-pressure-test.md` (keep only dimensions changing an Acceptance Example, Resolve Before Planning / Outstanding Question, assumption, or Non-Goal).

**STOP: read `references/synthesis-summary.md` before composing synthesis.** It owns the two-stage shape (internal 3-bucket draft → chat-time scoping synthesis), 4 render-conditional sections, keep/affirmability/detail tests, tier bullet budgets, anti-patterns, soft-cut, self-redirect, and doc-body routing. Fires for **all software tiers** (including Lightweight); skip on Phase 0.1b non-software route. Path A vs Path B presentation depth and wait conditions are governed strictly by `references/synthesis-summary.md` (do not revoke ongoing authorization due to Standard/Deep or a single revision).

#### 2.6 Claim Verification

When the upcoming Product Contract asserts checkable repo claims (absence claims, specific files/config/deps planning relies on), dispatch one generation-tier verifier ONLY when Dispatch Authorization Boundary is satisfied (may start alongside the Path B confirmation question); otherwise verify the same claims inline before Phase 3 with recorded fallback reason (bounded author self-check—never present as fresh-context verification).

- **Verifier brief:** pass one-line claim list + grounding dossier path (if any); verify directly against codebase (budget ~15 targeted reads) and return per-claim verdict: **confirmed** (`file:line`), **refuted** (contradicting evidence), or **unverifiable**.
- Must complete before Phase 3 even on automatic continuation (never skip). Correct refuted claims before writing; label unverifiable claims as explicit assumptions. Skip on Path A, when no checkable claims exist, or on non-software route; fall back inline if dispatch fails.
