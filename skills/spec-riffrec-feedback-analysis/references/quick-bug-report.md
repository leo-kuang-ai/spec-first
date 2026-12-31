# Quick Bug Report Path

Use for short clips (`< ~60s`), single bugs, or explicit quick/small requests (transcript-only requests stay in SKILL entrypoint).

1. Run quick command (`references/analyzer.md`) into temp output (`--no-transcribe` unless authorized). Read ONLY `analysis.md` + `analysis.json` (`<= 2` relevant `frames/` PNGs near complaints/failed clicks/errors).
2. Emit inline bug report in chat (write `bug-report.md` beside source ONLY if explicitly requested; NEVER create `docs/brainstorms/...`, `problem-analysis.md`, `requirements-kickoff.md`, or commit `raw/`/`frames/`): **Title** (observed symptom), **Steps to reproduce** (supported actions or `"not established"`), **Expected vs. actual**, **Evidence** (event/transcript/frame, without confusing duration with timestamp), **Suggested next step** (`spec-debug` / issue / escalation), optional obvious **Likely surface** (`file:line` + confidence).
3. **Escalation:** If multiple issues appear, finish the bounded quick report on the primary bug, list remaining signals concisely, and return `extensive-analysis-available` without reading `extensive-analysis.md`, rerunning analyzer, or invoking `spec-brainstorm` unless user explicitly confirms.
