# Boundaries and Routing

`spec-pov` judges a **supplied subject against this project** to return a decisive position (`Adopt`, `Trial`, `Hold`, `Reject`, `Not-our-problem`, document take, or approach choice). Out-of-scope routing:
- Neutral explainer (`"tell me about X"`) -> direct research answer (or deep-research tool), never forced verdict
- Defect enumeration in a doc -> `spec-doc-review`
- Inventing open options (`<= 5` candidates impossible without invention) -> `Hold` -> `spec-ideate` (then offer `spec-pov` on shortlist)
- Unclear criteria / scoping WHAT -> `Hold` -> `spec-brainstorm`
- Building decided choice -> `spec-plan`
- Fixing broken behavior -> `spec-debug` (`spec-pov` checks CVE exposure only)
- Product direction/thesis -> `spec-strategy`
- Zero local repo/doc material at all -> stop out-of-scope asking for project context instead of generic advice.
