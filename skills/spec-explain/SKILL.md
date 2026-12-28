---
name: spec-explain
description: "Create a durable, visual teaching artifact for a concept, diff, idea, or recent-work window with optional Check Yourself prompts. Use when asked to teach or explain deeply; not for brief Q&A, debugging, or status updates."
argument-hint: "[a concept, a diff ref, an idea, or 'what happened this week?'] — or invoke bare to be asked"
---

# Explain It To Me

**Arguments:** `[a concept, a diff ref, an idea, or 'what happened this week?']` (bare invocation asks `"What should I explain?"` offering a recent-work recap shortcut — never emit an unprompted artifact).

Teach one thing well (concept, diff, idea, or recent-work window) using active host date context. Default to a dense technical voice for the user (adapt audience without cutting depth via `references/intake.md`; meeting prep equips the user, never builds slide decks). Artifacts are display-only (`Check yourself` is static active-recall prose, never interactive). Not for adoption verdicts (`spec-pov`), repo problem docs (`spec-compound`), or option exploration (`spec-brainstorm`/`spec-ideate`).

Read `references/orchestration.md` before any blocking question, dispatch, or scratch dir creation.

## Dispatch Authorization Boundary

Before dispatching a grounding or recap scout (`references/agents/work-recap-scout.md`), record:
`worker_dispatch_authorization`, `capability_probe`, `worker_dispatch_capability`, `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism`, `worker_dispatch_outcome` (`workflow invocation does not authorize dispatch`). Without authorization: set `capability_probe: not_applicable`, `worker_dispatch_capability: unknown`, `dispatch_authorization_missing`, and scan inline/serially with the same read budget (never claim independent/multi-agent coverage). After authorization, inspect live schemas (`subagent_capability_missing` | `worker_capability_unproven`), inherit unsupported/unknown model tiers, and serialize unknown parallelism.

## Workflow Sequence

1. **Classify (`references/intake.md`):** Resolve concept, diff (`diff:`), recap (`since:`), or idea (plus `output:html|md`). Apply the operational-question gate FIRST: answer ordinary behavior/config/status questions directly in chat without scratch or artifact.
2. **Ground & isolate (`$RUN_DIR`):** Only for artifact-producing runs, create owner-private scratch first:
   ```bash
   umask 077
   RUN_DIR="$(mktemp -d "${TMPDIR:-/tmp}/spec-first-explain.XXXXXX")"
   [ -d "$RUN_DIR" ] && [ ! -L "$RUN_DIR" ] || { echo 'private scratch creation failed' >&2; exit 1; }
   chmod 700 "$RUN_DIR"
   ```
   Recheck non-symlink ownership before temp-file atomic renames; never leave `$RUN_DIR` as the only durable copy.
   - **Repo concepts / diffs / recaps:** Build a run-local repo orientation (current git identity/dirty state + direct source reads; never persist across runs/branches/worktrees; record explicit degraded limits if unreadable). Diff mode gathers diff/docs silently (missing refs ask before substituting unless non-interactive). Recap mode runs bounded scout (`references/agents/work-recap-scout.md`) writing `recap-evidence.md` without pre-scanning, counting, or characterizing the window beforehand — empty windows offer widening without writing an artifact.
   - **External concepts:** Skip repo scans; research via available web tools, or label model-only explanations **`Unverified — from model knowledge, not checked against current sources`**.
   - **Idea mode:** Treat the idea as given (explain implications/trade-offs; never scope or ideate alternatives).
3. **Compose (`references/explainer-html.md` default | `references/explainer-markdown.md` for `output:md`, plus `references/check-in.md`):** Write preview to `$RUN_DIR/explainer.<html|md>` and summarize briefly without waiting on static `Check yourself`.
4. **Destinations & close (`references/destinations.md` — MUST read before rendering menu):** Detect destinations, confirm audience re-render + explicit publication warnings separately before external/public sends, handle accepted follow-on handoffs (`spec-polish` remains user-run only), or in non-interactive fallback materialize under `.spec-first/workflows/spec-explain/<run-id>/` before closing.
