# Persona Activation Matrix

Lazy reference for `references/persona-selection.md` when the quick-reference table does not resolve a conditional persona.

- **`product-lens`:** Activate on (Leg 1) unsettled product position not settled by origin (debatable problem framing, build-vs-defer prioritization, outcome-predicting goals; pure mechanism choices excluded) OR (Leg 2) strategic weight (system trajectory/path dependency, identity/positioning bet, adoption/cognitive-load shift, visible opportunity cost).
- **`design-lens`:** UI/UX, frontend components, visual design, user flows/wireframes/screens, interactive controls (forms/buttons/nav/modals), responsiveness, or accessibility.
- **`security-lens`:** Auth/authz, login/sessions, external API endpoints, sensitive data (PII/payments/tokens/credentials/encryption), or third-party trust boundaries.
- **`scope-guardian`:** Multiple priority tiers (P0/P1/P2), > 8 requirements/units, stretch goals / future work, or misaligned goals vs scope.
- **`adversarial`:** High-value challenge surface — ANY of: requirements doc with >= 2 challengeable claims; high-stakes domain (auth, payments/billing, data migrations, privacy/compliance, external integrations, crypto); new abstraction/framework/major architectural pattern; plan lacking validated upstream Product Contract (`origin: docs/brainstorms/...`, `product_contract_source: spec-brainstorm`, or `legacy-requirements`; note `spec-plan-bootstrap` is greenfield); plan extending scope beyond origin; explicit alternatives or unresolved tradeoffs. **Do NOT activate** on routine plans staying within a validated upstream Product Contract without high-stakes domains or new abstractions.
