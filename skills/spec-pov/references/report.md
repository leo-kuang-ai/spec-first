# Optional Full Write-Up (`spec-pov`)

Load ONLY when user asks for full write-up (default output is compact chat verdict). Self-contained single-file HTML by default (Markdown when requested or feeding `spec-brainstorm`/`spec-plan`), saved to temp path or user-selected `docs/` path (do NOT invent a mandatory `docs/` directory). Cite dossier evidence concisely rather than dumping raw text:
- `Position`, `Question framed` (subject, intent, incumbent, tier), `Evidence` (project leg + external leg bullets with `file:line`/issue/URL), `Alternatives considered`, `Reversal trigger (Tier 2/3)`, and `Provenance` (verified vs warm conversation hypotheses).
- Publish externally ONLY with explicit destination + publication authority (otherwise return local file path).
