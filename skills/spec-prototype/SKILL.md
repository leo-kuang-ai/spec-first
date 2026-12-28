---
name: spec-prototype
description: "Build a throwaway runnable prototype to resolve a behavior or visual question requiring human experience. Not for product discovery (spec-ideate/spec-brainstorm), routine polish, production code, or unattended runs."
argument-hint: "[question, brainstorm path, or plan path]"
---

# Prototype

Build a throwaway runnable artifact sized to settle a named behavior (driveable) or visual (rendered) question — never production code. Web is default. Require `blocked-human-experience-required` when no human can inspect, the question is undefined, or in `unattended/pipeline mode`. Direction discovery ("what should we build next?") routes out to `spec-ideate` or `spec-brainstorm`.

- **Reads:** `references/scoping.md` before scoping/repo reads; `references/build.md` + `references/preview.md` before writing artifacts (load `references/craft-floor.md` only for visual questions; `references/write-back.md` only when writing back decisions to an existing plan/contract).

## Run-Local Phases (Invocation Labels Only)

| Phase | Allowed output & scope | Exit |
| --- | --- | --- |
| `entry` | Resolve question and owner | Bounded question, else `unresolved` |
| `scoping` | Modality, throwaway root, options, limits | Question + proposed side effects shown |
| `awaiting-go-ahead` | Verify/request missing or expanded effect authority | Explicit go-ahead or `abandoned` |
| `building` | Throwaway artifact only (zero production source edits) | Runnable artifact or `unresolved` |
| `preview-running` | Explicit loopback URL (`127.0.0.1` or `::1`) | Human inspects |
| `awaiting-human-decision` | Options + limitations (no inferred winner) | Human chooses, defers, or abandons |
| `decided` | Record `decisions.md` + hand off to `spec-brainstorm`/`spec-plan` | Decision written |
| `unresolved` / `abandoned` | Stop owned server; return question/paths/limits | No production write-back or `decisions.md` |

## Boundaries & Output

- Claim ONE private root under `.context/compound-engineering/ce-prototype/<date>-<slug>/` only after passing `git check-ignore` and ownership/symlink checks (else private OS temp via `references/preview.md`); never delete kept prototypes or create duplicate directories. Keep secrets out of artifacts, args, logs, and handoffs.
- Honor existing explicit scoped build authority; ask only for missing or expanded local effects (discussion-only grants no file/server side effects).
- Preview binds strictly to `127.0.0.1` or `::1` with strict same-origin CSP; stop via the token-bound loopback endpoint only (never signal a PID directly; unverified server identity stops blocked).
- Write `decisions.md` ONLY after an actual human choice (never from passing checks). Never create `spec-proof` or upload external docs; return artifact path, human decision state, next owner, and limitations.
