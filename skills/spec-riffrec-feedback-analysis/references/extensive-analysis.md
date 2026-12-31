# Extensive Analysis Path

Use for recordings `> ~60s`, multi-issue/workflow walkthroughs, or explicit requirements capture feeding `spec-brainstorm` (over-capture first; never drop low-priority items; capture facts/inferences/requirements separately).

1. Run extensive command (`references/analyzer.md`, honoring `--no-transcribe` unless authorized), then read `analysis.md`, `problem-analysis.md`, `review-prompt.md`, `requirements-kickoff.md`, and `source-materials.md`.
2. Inspect high-signal `frames/` screenshots (complaints, repeated/failed clicks, failed requests/console errors) and populate `problem-analysis.md` under exact headings: **Visual/UI Problems**, **Functional Problems**, **Requirements**, **Usability/UX Problems** (focus on WHAT is wrong, distinguishing Observed facts / Inferences / Requirements).
3. In product workspaces, map source locations (`Likely buggy surface` | `Missing or incomplete surface` | `Indirect surface` | `Unknown` with IDs, `file:line`, and `High|Medium|Low|Unknown` confidence; parallelize ONLY when Dispatch Boundary & privacy allow).
4. Return `ready-to-brainstorm` pointing to `spec-brainstorm <requirements-kickoff.md>` + `source-materials.md` with `analysis_batch_id` + `analysis.json` digest (re-verify stale same-path artifacts on re-runs!). Only invoke `spec-brainstorm` if explicitly authorized (`extract-only` / headless runs stop after returning the handoff without writing under `docs/plans/`).
