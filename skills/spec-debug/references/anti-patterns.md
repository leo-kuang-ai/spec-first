# Debugging Anti-Patterns

Read before forming Phase 2 hypotheses.

- **Restated prediction:** Predicting what is already implied on the same line cannot disprove a hypothesis. Name a non-obvious observable in another path/scenario you have not checked yet.
- **Shotgun debugging:** Multi-variable edits obscure cause. Keep one hypothesis, one change, one test; revert failed attempts before trying the next.
- **Confirmation bias:** Ambiguous logs, unexercised green tests, or shifted errors are not proof. Name what observable evidence would **disprove** the hypothesis before confirming it.
- **"Works now, move on":** Symptom disappearance without a gap-free causal chain (no "somehow"/"I think") indicates a masked symptom or timing fluke.
- **Shortcut warnings:** Pause on: proposing a fix before root cause; trying hypothesis #4 without new evidence; skipping code reads from confidence; calling a multi-attempt bug "just..."; or dismissing local-vs-CI differences.
- **Escalation triggers:** Cross-subsystem scatter (design issue), contradicting evidence (wrong mental model), local-vs-CI divergence (env/timing/data), or passing fix with wrong prediction (coincidental patch) -> `references/triage-and-escalation-details.md`.
