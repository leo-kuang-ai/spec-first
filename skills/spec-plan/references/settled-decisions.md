# Session-Settled Decisions

Source: `skills/_shared/references/settled-decisions.md` (sync via `node scripts/sync-shared-references.js`; regression: `tests/unit/settled-decisions-contracts.test.js`). Carries forward user choices examined in the current conversation so later phases do not re-litigate them.

## Settlement Test & Provenance Classes

Classify by whether the choice survived examination — not user confidence:

- **Settled** — a tradeoff, alternative, or risk was surfaced and the user chose with it in view:
  - `user-directed` — user chose against/between surfaced options ("no, do X").
  - `user-approved` — agent surfaced the tradeoff and proposed an option; user assented (also the relabel target when a later accepted revision changes a settled decision).
- **Directive** — unexamined user assertion (cold "build it with X"). Not settled. Receives exactly one in-pipeline challenge during research/pressure-test; the artifact is the sole challenge ledger (no second challenge later; unanswered challenges surface only via the calling pipeline's divergent/residual channel).
- **Unlabeled** — agent-inferred/proposed without user engagement, or passing "sounds good" without an examined tradeoff. Never annotated.

**No self-settling.** An agent never labels its own unexamined proposal or upgrades bare assent to `user-directed`. Only the user's conversation acts mint provenance.

## Inline Annotation Protocol

Attach to the decision's Key Technical Decision (plan) or Key Decision (brainstorm Product Contract) entry:

`(session-settled: user-directed — chosen over <alternative>: <one-line reason>)`

- Stable greppable/test-pinned tokens: `session-settled:`, `user-directed`, `user-approved` (write alternative and reason in the artifact's language). A label records a choice, never execution permission.
- Self-contained (readable without conversation access). No sidecar files, frontmatter registries, weights, or lifecycle fields.

## Capture, Research & Pipeline Brief Rules

- Never re-ask a settled decision; render in scoping synthesis as a `"Carrying forward:"` line and skip in question phases.
- **Evidence contradiction ladder:** nothing found -> proceed silently; suboptimal-but-workable -> proceed as settled and attach a conflict call-out at artifact-write time only (post-write consumers never mutate the artifact); invalidating (infeasible, wrong-thing, destructive) -> stop as blocked per pipeline contract. A settled label never suppresses defect or infeasibility severity.
- **Subagent context:** Pass settled decisions and rejected alternatives as factual scope plus: `"If you find evidence a settled decision cannot work, report it — do not suppress it."` Omit advocacy/rationale, and keep adversarial/validation lenses blind to settlement markers.
- **Pipeline brief input:** Each carried entry requires decision, class, rejected alternative, and one-line reason (missing rejected alternative fails the settlement test -> demote to directive or open area). Once the artifact is written, the artifact is canonical and the brief carries no further authority.
