# Explainer HTML Rendering

Load at compose time (Phase 3). Not a plan artifact (no nav sidebar or `R/U-ID` anchors).

- **Hard invariants:** Single self-contained HTML5 file (`<style>` + inline SVG/base64 only, system font stack, ZERO external network requests); visible single-source metadata header (`title`, `date`, `input_shape`, `subject`, plus `Unverified — from model knowledge, not checked against current sources` if model-only — ZERO hidden `<meta>`/`data-*`/JSON mirrors); display-only (zero scripts/forms/click handlers); ASCII-only CSS/IDs; zero internal scratch/run-id/auth/machine tokens in body; visible composition footer (`Composed YYYY-MM-DD by spec-explain`).
- **Show-then-tell & ergonomics:** Lead each core concept with one real visual + full prose equivalent (SVG architecture diagram, annotated diff hunk snippet, numbered state strip, date timeline, or contrast table). Cap prose ~`70ch`, keep real highlighted snippets, verify offline render + `open <path>` before presenting.
