# Divergent Ideation (Phase 2 — Software Modes)

Read after Phase 1 grounding + Phase 1.5 scouts and before building ideation prompts. Inherits `SKILL.md` Dispatch Authorization Boundary & Model Tiers (inline fallback preserves all 6 frames and axis coverage without claiming independent agent diversity or fresh-context verification).

## Fleet & Scaling

With authorized dispatch, run parallel workers (omit `mode` so host permissions apply); else run the same role lenses serially inline:
- **Default (5 roles / 6 frames):** 3 generation-tier agents (1. Pain & friction; 2. Inversion, removal, or automation; 4. Leverage & compounding) + 2 ceiling-tier agents (5. Cross-domain analogy; 3. Assumption-breaking & reframing + 6. Constraint-flipping).
- **Surprise-me / `go deep`:** 6 ceiling-tier agents (1 frame each).
- **Issue-tracker mode (repo only, usable themes returned):** up to 4 agents — cluster-derived theme frames on generation tier (ordered by leverage: severity, recurrence, breadth, prevalence; pad from default 6 at native tier if < 3 themes). Insufficient signal falls back to default 5-agent/6-frame fleet preserving resolved overrides/volume.

Target ~6–8 ideas/frame (~36–48 raw default, ~24–32 issue mode; ~25–30 post-dedupe). Apply `references/scope-gates.md` Phase 0.5 scaling (`tactical`: 3–4 ideas/frame, 2–3 verification reads/agent — restored to >= 5 if explicit raw total exceeds tactical default; default 5 reads; `go deep` 10 reads and suppresses tactical completely; disclose reduced depth if fixed budget cannot cover a large raw total; carry overrides to verifier and final cut).

## Cache-Friendly Dispatch Payload

Keep `<grounding>` byte-identical across all dispatches (longform shared content first, agent task last):
- `<grounding>`: consolidated grounding summary + evidence gists + absolute `<scratch-dir>` dossier paths (instruct agents to read dossiers as evidence; in elsewhere modes, user-research dossiers or grounding summary).
- `<constraints>`: user prompt, focus hint, and directive `User-named references` (ideas violating these are out; user-supplied *research* artifacts stay in `<background>`, never `<constraints>`).
- `<background>`: codebase/topic context, additional context, learnings, external context, user-supplied research.
- `<axes>`: Phase 1.5 axis list when present (omit when decomposition skipped).
- `<task>`: frame bias, volume target, ambition charter, per-agent verification-read budget, and per-idea contract (raw candidates only; critique comes later).

**Ambition charter (include verbatim):** *"Generate the smartest, most inventive ideas your frame can reach — ideas a strong team would say 'we have to do this' about. Treat your first few obvious ideas as warm-up and keep only those that earn their place once non-obvious ideas exist. Sharpen any generic listicle idea with grounding evidence or drop it. Anchor every idea in specific grounding entries."*

**Verification reads:** up to 5 targeted reads/agent (2–3 tactical, 10 `go deep`) following dossier `file:line` pointers (`direct:` MUST quote a line actually read; elsewhere verifies against user context/dossiers).

## Six Frames, Axis Spread & Output Contract

Frames are starting biases (follow cross-cutting threads): (1) Pain & friction, (2) Inversion/removal/automation, (3) Assumption-breaking & reframing, (4) Leverage & compounding, (5) Cross-domain analogy, (6) Constraint-flipping.
- **Axis spread:** when `<axes>` present, distribute across axes and tag each idea with its single central `axis`.
- **Surprise-me addendum:** explore Phase 1 material through your frame to discover the most interesting subject(s) — basis may justify why *this* subject matters.
- **Per-idea fields (required):** `title`, `summary` (2–4 sentences), `axis` (when decomposed), `basis` (`direct:` verbatim quote/file/issue/user context | `external:` named prior art + source | `reasoned:` written-out first-principles argument — mandatory, no speculation), `why_it_matters`, `meeting_test` (waived when tactical active). Honor asked scope (never expand one flow into a whole-product rewrite) and subject identity (no subject-replacement pivots).

## Merge, Synthesis, Axis Recovery & Checkpoint A

1. Merge and dedupe into one master candidate list.
2. Cross-cutting synthesis: add 3–5 strong multi-frame combinations (5–8 in surprise-me where cross-subject convergence shines).
3. **Axis-coverage recovery (when axes exist):** for empty axes, dispatch 1 recovery agent (best-fit frame, native tier, ~3–5 ideas), **capped at 2 axes total**; merge/dedupe and record unrecovered empty axes in Rejection Summary (`axis: <name> — recovery skipped (cap reached)`).
4. Weight toward focus without dropping stronger adjacent ideas; spread across workflow/DX, reliability, extensibility, missing capabilities, docs/knowledge, maintenance, and leverage.
5. **Checkpoint A (V17, best-effort):** write `<scratch-dir>/raw-candidates.md` (with attribution; warn on write error; preserve scratch until deliverable is recoverable).

Read `references/post-ideation-workflow.md` before Phase 3 critique.
