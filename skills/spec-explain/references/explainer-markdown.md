# Explainer Markdown Rendering

Load at compose time (Phase 3) when `output:md` is active. Same content discipline as HTML, pure Markdown only (zero raw HTML, `<details>`, or inline styles):
- **YAML frontmatter:** Stable keys `title`, `date`, `input_shape`, `subject` (+ `unverified: true` if model-only). Open body with target question + short answer (repeating `Unverified — from model knowledge, not checked against current sources` visibly).
- **Hygiene & links:** Display-only (`Check yourself` plain text); zero internal scratch/run-id/auth/absolute paths; compute repo-relative links relative to final destination (or plain `path:line` when destination is unknown).
- **Visuals:** Replace HTML widgets with fenced `mermaid` (`flowchart TB`/state/sequence — never hand-drawn ASCII boxes), language-tagged code blocks with inline *why* comments, dated lists, or tables alongside full prose.
