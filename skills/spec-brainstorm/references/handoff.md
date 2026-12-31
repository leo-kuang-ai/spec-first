# Handoff

## Owner-Local Context Facts Adapter

Adapt the written requirements artifact locally as `context_facts_adapter/v1` (`owner: spec-brainstorm`, `source_identity`, `source_refs`, `freshness`, `artifact_type`, `limitations`). Script-owned facts cover git identity, hashes, paths, and timestamps; requirement sufficiency and open questions remain LLM judgment; provider outputs stay advisory until cited sources are rechecked. Never import `spec-write-skill`'s package inspector or invent premature shared helpers.

**Prototype option:** when a remaining behavior/feel question requires a runnable artifact a human can experience, invoke `spec-prototype` seeded with the current brainstorm (never for settled visual probes; never offer Proof or external uploads).

Load Phase 4 after writing the warranted doc or completing brief alignment. If the user already chose the next destination or ended the discussion, honor that without reopening the menu.

## 4.1 Present Next-Step Options

Count visible options for the current state:
- **Fits host option cap** (e.g., 4 on Claude Code, 2–3 on Codex): use the host's blocking question tool (pre-load if unloaded; omit the numbered-list hint).
- **Exceeds host option cap:** render a numbered list in chat with *"Pick a number or describe what you want."* Never silently skip.

**Blocking questions guard:** if `Resolve Before Planning` is non-empty, ask blocking questions now one at a time by default, retaining the next highest-impact question, source attempt, Product Contract write target, source refs/snapshots/limitations/invalidation conditions in the durable artifact. If the user insists on proceeding anyway, convert each remaining item into an explicit decision, assumption, or `Deferred to Planning` first. If pausing, present as paused/blocked. **Hide** both `Create the implementation plan` and `Ship it autonomously with spec-lfg` while `Resolve Before Planning` is non-empty.

Use **absolute paths** for chat file references (omit `Plan artifact:` if no doc was written):
- *No blockers:* `Brainstorm complete.\n\nPlan artifact: <absolute path>\n\nWhat would you like to do next? (Pick a number or describe what you want.)`
- *Paused with blockers:* `Brainstorm paused. Planning is blocked until the remaining questions are resolved.\n\nPlan artifact: <absolute path>\n\nWhat would you like to do next? (Pick a number or describe what you want.)`

Render only applicable options, renumbered contiguously from 1:
1. **Create the implementation plan** *(recommended)* — hand off to `spec-plan`. Shown only when `Resolve Before Planning` is empty.
2. **Ship it autonomously with `spec-lfg`** — full autonomous pipeline: `spec-lfg` plans (`spec-plan`), implements, simplifies, delegates a group of independent, read-only reviewers to perform code reviews and apply approved fixes, opens a PR, and monitors CI to green. **Opens a PR and pushes a branch. This option grants only the independent read-only review permissions specified above, and does not authorize any worker dispatch. When browser verification applies, the caller or upstream runtime must provide a caller-owned target origin; selecting this option does not authorize a project server command (missing origin blocks browser flow rather than auto-starting a server).** Shown only for software brainstorms (`execution: code`) with `Resolve Before Planning` empty **and a unified plan artifact created**.
3. **Pressure-test the requirements** — run `spec-doc-review` (report-only for both `md` and `html`: `fixes_applied: 0`; requirement edits stay owned by `spec-brainstorm` or a later explicit `mutation:apply-fixes` request). Shown whenever a unified plan exists.
4. **Open in browser** — open the `.html` unified plan locally. **Render only when `OUTPUT_FORMAT=html` and an HTML unified plan exists.**
5. **More clarifying questions to sharpen the doc** — return to Phase 1.3 dialogue. Always shown.

No "done"/"pause" option (user ends by dismissing or saying finished). **Post-review nudge (subsequent rounds):** if `spec-doc-review` left unaddressed P0/P1 findings, add a one-line nudge referencing `"Pressure-test the requirements"` by label (never by number).

## 4.2 Handle the Selected Option

Match by label, paraphrase, or rendered number; treat unmatched free-form input as clarification.

- **"Create the implementation plan":** immediately load `spec-plan` with the unified plan path (or concise confirmed summary if no doc) plus `<private-scratch-dir>/grounding.md` if present. Do not print closing summary first.
- **"Pressure-test the requirements":** load `spec-doc-review` with `<unified-plan-path>` (`md`) or `mutation:report-only <unified-plan-path>` (`html`, byte-preserving zero-write). On `"Review complete"`, re-evaluate gates/residual P0/P1 nudge and re-render Phase 4 options. Do not print closing summary yet.
- **"Ship it autonomously with `spec-lfg`":** The current user's selection is the explicit request for the disclosed autonomous pipeline and its commit, push, PR, and CI side effects. Immediately invoke the
`spec-lfg` skill in-session via the host's skill-invocation primitive, passing the exact absolute unified plan path (identical to `Plan artifact:`) as the complete argument payload (no prefix, label, prose, relative path, or substitution). Resolve the exact canonical/namespaced `spec-lfg` entry from the host's available-skills list; never shorten it to `lfg` (a rejected short-name call does not prove `spec-lfg` is uninstalled). Do not also start `/goal` or load `spec-work`. If the host exposes no skill-invocation primitive, print the exact host-native `spec-lfg` command with the absolute path as degraded fallback. Do not print closing summary first.
- **"More clarifying questions to sharpen the doc":** return to Phase 1.3, then back to Phase 4.
- **"Open in browser":** display the absolute `.html` path (and invoke host browser-open primitive like `open`/`xdg-open`/`start` when available), then return to Phase 4 options.
- **Finished or paused with blockers:** read `references/handoff-closing-summary.md` to emit the format-accurate closing summary and end the turn.
