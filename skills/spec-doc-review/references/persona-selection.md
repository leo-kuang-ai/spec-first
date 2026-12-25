# Selecting The Review Roster

## Select Conditional Personas

Use this quick-reference first; **STOP** and read `references/persona-activation-matrix.md` if any conditional persona remains unresolved:

| Persona | Activate when document... |
|---------|---------------------------|
| `product-lens` | Stakes an unsettled product position (what/why/priority) not settled by origin, OR carries strategic weight beyond the immediate problem. |
| `design-lens` | References UI/UX, frontend components, user flows, wireframes, interactions, responsiveness, or accessibility. |
| `security-lens` | Mentions auth/authz, login/sessions, external APIs, sensitive data (PII, payments, tokens, credentials, secrets, encryption), or third-party trust boundaries (ordinary internal data alone excluded). |
| `scope-guardian` | Has multiple priority tiers (P0/P1/P2), > 8 requirements/units, stretch goals, or scope-goal misalignment. |
| `adversarial` | Presents a high-value challenge surface: high-stakes domain, significant new abstraction/pattern, greenfield plan without validated upstream, explicit alternatives, or unresolved tradeoffs (routine complexity alone excluded). |

## Apply Roster Budget

Always include `coherence-reviewer` + `feasibility-reviewer`. Filter conditional candidates BEFORE Phase 2 dispatch (never merge personas; only skip excess):
- `lite`: 0 conditionals (`N = 2`; skip all with `reason=lite`).
- `standard` (default): <= 1 conditional (`N <= 3`); tie-break priority: (1) `security-lens`, (2) `adversarial`, (3) `design-lens`, (4) `product-lens`, (5) `scope-guardian` (record skipped with `reason=budget`).
- `full`: all qualifying conditionals (`N = 2–7`).
- **User override:** honor explicitly named personas even under `standard`/`lite` and note `override=user` on `cost-shape:`.

## Emit `cost-shape:` & Announce

After fixing the roster and before dispatch, emit one advisory `cost-shape:` line in `output_mode: text` (in `output_mode: json`, suppress all external announcements/prose and store the same facts inside `coverage` and `limitations`):

```text
cost-shape: profile={lite|standard|full} N={count} personas=[{comma-separated short names}] skipped_conditional=[{name:reason},…] doc_bytes={utf8_bytes_or_unknown} slices={unified|full|mixed} isolation={min|degraded_inherited}
```

`slices`: `unified` (all leaves get section slices), `full` (all get full doc), `mixed` (e.g., task pack + focused source-plan sections + deterministic receipt). Announce selected personas and reasons in text mode only.
