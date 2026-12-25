# Post-Ideation Workflow (Phases 3–5)

Read after Phase 2 merge/dedupe and before critique, persistence, or handoff. Inherits `SKILL.md` Dispatch Authorization Boundary (inline fallback keeps its reason code and never claims independent/fresh-context coverage).

## Phase 3: Adversarial Filtering

Two roles — **basis verification** (generation tier), then **orchestrator arbitration**:
1. **Basis verification:** when authorized & capable, dispatch a fresh-context verifier receiving ONLY the consolidated grounding summary (gists + dossier paths) and merged candidate list (zero generation history) to return `sound`/`weak`/`refuted` verdicts checking `direct:` quotes, `external:` prior art, `reasoned:` logic, and `meeting_test` (explicitly state when tactical scope waives `meeting_test` — suppressed by `go deep` grants no waiver). Without dispatch authority/capability, run the same refutation rubric inline/serially with matching reason code (`dispatch_authorization_missing`/`subagent_capability_missing`/`worker_capability_unproven`). Under `go deep`, a second ceiling-tier critic follows the same gate. If verifier dispatch fails, fall back to orchestrator-only filtering and note degradation in Rejection Summary.
2. **Orchestrator arbitration:** weigh verdicts without being bound (state reasons when overruling). Retain actually read source/quote + verification status for every surviving load-bearing basis — never label an unverified citation `direct:` (narrow or mark hypothesis if read budget exhausts). Write a one-line rejection reason per cut candidate: too vague, not actionable, duplicate, ungrounded, low value/cost, already covered, better as brainstorm variant, **unjustified basis**, **basis refuted**, **below ambition floor** (unless tactical waived), **subject-replacement**, or **scope overrun**.
3. **Score & cut:** weigh groundedness, **basis strength** (`direct:` > `external:` > `reasoned:`), value, novelty, pragmatism, leverage, burden, overlap, and **axis spread** (list-level tie-breaker; note any zero-survivor axis in Rejection Summary). Target resolved explicit survivor count (default **5–7**; stricter second pass if too many, honest shortfall if fewer — never pad).

## Phase 4: Automatic Persistence & Summary

Write **Checkpoint B (V17, best-effort)** to `<scratch-dir>/survivors.md` before writing the deliverable.

### 4.1 Write Deliverable (Automatic)
1. **Directory & extension:** follow `OUTPUT_FORMAT` (`.html` default, `.md` override). Repo mode -> ensure `docs/ideation/`; elsewhere with existing `docs/ideation/` -> use it; otherwise return complete deliverable inline and offer a user-chosen durable path (NEVER use scratch or arbitrary CWD as sole deliverable or create `docs/ideation/` for unrelated subjects).
2. **Path:** `<dir>/YYYY-MM-DD-<topic>-ideation.<ext>` (or `open-ideation`; fresh runs add unique suffix rather than overwriting same-day files; explicit resume updates existing file in place).
3. **Load contracts at write time:** read `references/ideation-sections.md` and the format-rendering reference matching `OUTPUT_FORMAT` — `references/markdown-rendering.md` for `md`, `references/html-rendering.md` for `html`.
4. **Write & verify:** on write failure announce error, return complete deliverable inline, offer durable path; read back successful writes before reporting path.

### 4.2–4.3 Summary & Open
When a durable file was confirmed, present a concise orientation (do NOT reprint full deliverable): counts + path (`Wrote 7 ranked ideas (36 raw, 13 cut) across 5 axes -> <abs-path>`), one-line ranked index (`1. <Title> · <axis> · Conf <H/M/L> · Cx <S/M/L>`), top pick sentence, and any zero-survivor axis. For HTML in interactive sessions, best-effort open via host open primitive (`open`/`xdg-open`/`start`; skip in headless/pipeline) and print absolute path.

## Phase 5: Next Steps

Ask via blocking question tool (numbered fallback ONLY if unavailable/errored; accept free text). For inline-only deliverables omit open/commit/delete and offer a durable path; never say "saved" without readback.

**Stem:** `"Your ideation is saved to <path>. What next?"` (Renumber visible options contiguously; prose nudge: `"Don't want it kept? Say 'discard' and the agent deletes the file."` — create-only, never deletes resumed/pre-existing docs.)
1. *(HTML only)* **Open in browser** -> re-open and return to menu.
2. **Brainstorm one idea with `spec-brainstorm`** -> identify idea (skip if already named), build a focused feature-shaped seed (NOT the whole file, NOT a bare pointer): `<title> — <description>. Basis: <basis/evidence>. Source snapshot: <commit/version or dirty/unknown; mark stale if HEAD/cited source moved>. Why it matters: <rationale>. Known tradeoffs: <downsides>. Evidence limitations: <limits>. Unverified assumptions: <assumptions|none>. Relevant rejected alternative: <one adjacent reject + why>. (Seeded from spec-ideate: <path>, idea "<title>")`. If user explicitly chose that tradeoff, append one transient settled-decision entry (`user-directed`/`user-approved`, never for agent-ranked ideas; `spec-brainstorm` becomes durable owner); omit implementation HOW and browser helpers. Load `spec-brainstorm` with that seed (repo mode never skips straight to `spec-plan`).
3. **Discuss or refine the ideas first** (§5.3), **Done — keep the file and stop** (§5.4), or free-text **Discard** (§5.5) -> load `references/post-ideation-refine-and-finish.md`.

After durable output is confirmed, reap `<scratch-dir>` best-effort (log cleanup failure as limitation). Verify quality bar: grounded bases verified, meeting-test honored (unless tactical waived), no subject-replacement, axis spread checked, every cut has a reason, deliverable recoverable, brainstorm handoff seeded cleanly.
