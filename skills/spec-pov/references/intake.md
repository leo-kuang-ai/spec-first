# Establish the Frame Before Grounding

Load at Phase 0 before grounding. Set output mode (chat verdict default; full write-up is opt-in later), cold vs warm (`references/invocation.md`), subject, intent, frozen candidate set, and reversibility tier (`1/2/3`) without guessing.

1. **Orient once (cheap pre-grounding):** Read pasted context, recognize bare topic (<= 1 search), or lightly fetch bare link (ask user if unreachable/paywalled).
2. **Classify intent:** `Adopt` | `Migrate / replace` | `Compare` | `Exposure` (CVE/deprecation) | `Document take` (defects review belongs to `spec-doc-review`) | `Approach set` (developed choices only) | `Explainer` (route out as general research, never fake verdict).
3. **Propose if ambiguous (max 1 question):** State clear frame in 1 line when obvious; if ambiguous, propose 2–3 concrete framings via host blocking question tool (relying on built-in free-text for "other").
4. **Selection hatch, freeze & tier:** Use `references/boundaries.md` if fit unsure (`spec-ideate` / `spec-brainstorm` / `spec-plan` route-outs). Freeze complete candidate set (all candidates + status quo + reject framing/all). Assign tier: `Tier 1` (two-way door: dep/lint/config), `Tier 2` (bounded one-way: DB/API/migration), `Tier 3` (high-stakes irreversible: security/legal/privacy/public contract).
