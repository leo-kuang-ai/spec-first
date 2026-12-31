# Spec-First Feedback Format

Schema for extensive feedback artifacts (`docs/brainstorms/riffrec-feedback/<stem>/`, repo-relative paths only — zero absolute local paths, label visual inferences explicitly, describe WHAT not HOW).

## Finding Shape (`### F1. <Short problem title>`)

Include `Impact`, `Observed`, `Expected` (stated vs labeled inference/`unknown`), `Evidence` (moment ID/quote/frame), `Confidence` (`High|Medium|Low` + reason), and `Requirement candidates`.

## Requirements Kickoff (`requirements-kickoff.md`)

YAML frontmatter (`date`, `topic`) + `# <Topic Title>` with required sections:
- `## Problem Frame`, `## Actors` (`A1`, `A2`, `A3?`), `## Key Flows` (`F1` Trigger/Actors/Steps/Outcome/Covered by)
- `## Requirements` (`**Candidate product behavior (not confirmed by this capture)**` `R1...` + `**Feedback evidence and reviewability**`)
- `## Acceptance Examples` (`AE1. **Covers R1.** Given..., when..., outcome`), `## Success Criteria`, `## Scope Boundaries`, `## Key Decisions`, `## Dependencies / Assumptions`
- `## Outstanding Questions` (`### Resolve Before Planning` + `### Deferred to Planning` `[Technical]`)
- `## Next Steps` (`-> spec-brainstorm to confirm, correct, and regroup the captured requirements before any planning.`)
