---
name: spec-riffrec-feedback-analysis
description: "Analyze explicit Riffrec captures (`riffrec-*.zip`, bundle, or labeled media/notes) for setup, transcripts, quick bug reports, or extensive brainstorm material. Not for generic audio/video transcription or meetings."
---

# Riffrec Feedback Analysis

Process synchronized screen + voice + event Riffrec feedback bundles (`riffrec-*.zip` or `session.json` + `events.json` + media).

## Route Selection

Ask once if input ambiguity (duration/event count) still leaves path unclear:
- **Setup (`references/install-riffrec.md`):** No recording yet; explain installation and capture setup without running analyzer.
- **Transcript only:** Return verified local transcript text/timestamps/gaps directly; if missing, run `references/analyzer.md` into a fresh temp dir ONLY with explicit third-party transcription authorization (never reconstruct speech from events/screenshots).
- **Quick bug report (`references/quick-bug-report.md`, `<= 60s` or single/quick issue):** Read `references/analyzer.md` first, emit concise report, keep ephemeral (never auto-write `docs/brainstorms/...`; broader scope returns `extensive-analysis-available`).
- **Extensive analysis (`references/extensive-analysis.md`, `> 60s` or multi-issue/requirements):** Read `references/analyzer.md` first, map against `references/spec-first-feedback-format.md`, write to `docs/brainstorms/riffrec-feedback/<stem>`, and return `ready-to-brainstorm` handoff (invoke `spec-brainstorm` ONLY with explicit workflow authorization).

## Privacy, Egress & Dispatch Boundaries

- Keep `raw/`, `frames/`, manifests, and `analysis.json` local-only by default (only reviewed sanitized text + repo-relative paths leave under explicit destination/commit authority).
- **Transcription egress:** Record `transcription_egress_authorization: authorized | missing` before running analyzer (ambient API keys or dispatch authority never grant consent). Pass `--transcribe` ONLY when authorized; else pass `--no-transcribe` and report missing transcript limits.
- **Dispatch (`worker_dispatch_authorization`):** Record `worker_dispatch_authorization: authorized | missing`, `capability_probe`, `worker_dispatch_capability`, `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism`, `worker_dispatch_outcome` (`workflow invocation does not authorize dispatch`). Without authorization, set `capability_probe: not_applicable`, `worker_dispatch_capability: unknown`, `dispatch_authorization_missing`, and inspect inline/serially without claiming independent analyst coverage (`subagent_capability_missing` / `worker_capability_unproven` on post-auth probe). Respect local-only/privacy minimum in all worker packets.
