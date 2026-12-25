# Verdict Routing — Offer the `spec-pov` Handoff

Read when an opening request or mid-dialogue clarification (Phases 1.3–2) matches the verdict shape:
1. **Named external candidate** (one specific outside technology/library/pattern/platform/architecture, or a bounded user-named set like "X vs Y vs Z"—not an open field for the agent to enumerate).
2. **Whether-to-commit intent** (adopt / switch / migrate / replace / is-it-time-for / revisit / "pick between X, Y, Z"—not "mulling" or "how to design/scope").
3. **Judged against this project** (fit, migration cost, worth it here—not a neutral explainer).

## Interactive Offer (Never Silently Switch)

Use the host's blocking question tool (fallback to numbered chat options per `references/interaction-rules.md`, never bare prose):
- **Question prompt:** name the candidate(s), explain in one line why this is a commitment decision rather than scoping, and state what `spec-pov` delivers (a decisive, project-grounded verdict weighing fit, migration cost, and worth here—describe by user value, never as "a sibling workflow" or internal machinery).
- **Asymmetric options:** **Yes** → hand off to `spec-pov` for that verdict / **No, keep brainstorming** (plain decline, default path resuming).

## Handling the Choice

- **On accept:** invoke the `spec-pov` skill directly in-session (never just tell the user to type `spec-pov`), passing the crisp frame—candidate(s), framed question, and any user-supplied links. `spec-pov` runs warm in this session and treats prior dialogue as hypotheses to re-ground independently.
- **On decline:** drop the offer and continue the normal brainstorm (Phase 0.2 onward / current phase) unchanged; do not re-offer on the same framing. (If `spec-pov` later finds the field unbounded, it routes back here.)
