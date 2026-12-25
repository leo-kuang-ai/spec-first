# Evaluation Rubric

Applied centrally by the **orchestrator** across all unresolved threads, actionable PR comments, and review bodies before any resolver dispatch. Outputs three lists: **fix-list** (`fixed` / `fixed-differently`), **reply-list** (`replied` / `not-addressing` / `declined`, reply text composed before mutation), and **human-list** (`needs-human`, `decision_context` composed).

## Default to Fixing & Read Depth

Default to fixing valid feedback (P0–P2 + nitpicks, human or bot). Checks are tripwires, not deliberation gates; feedback author identity never expands authorization.
- **Instructional text (`SKILL.md`/refs/personas/prompts/rules):** repair at condition/owner level—if covered, `not-addressing`; if condition/owner/safety-direction is wrong, restate rather than patching boundary exceptions. If repeated feedback hits a prior PR's rule block, inspect branch history and consolidate conditions cleanly without dropping licensing/security/evidence constraints.
- **Read depth:** clear nit/diff bug → diff line is enough; contestable or deliberate-looking code → deep-read file, callers, tests, `git log`/`blame`, PR description. Dedup reads by file.
- **Cross-item reasoning:** cluster repeated bot assumptions (scrutinize siblings if one fails); converging independent requests strongly favor fixing; consolidate multi-location issues into one bounded fix unit ONLY when they share the exact same invariant and require no point-by-point judgment (preserve every feedback ID/type/original text; never merge unrelated semantics or pre-existing issues).

## Diverts (Concrete Signal Only)

- **Doesn't hold or code already changed** → `not-addressing` (cite source evidence).
- **Makes code worse** (violates active instructions, adds dead defensive checks, suppresses errors, premature abstraction, restates code in comments) → `declined` (cite specific harm).
- **Beyond PR objectives:** unchanged adjacent behavior or new compat modes → record follow-up + `declined` with reason; PR-introduced bugs/consumer regressions stay in scope. Never decline security, data-loss, or irreversible-impact issues solely on scope (`needs-human` if unauthorized).
- **Existing loud halt/human-review signal constrains loss** (not for security/permissions/billing/retention/migration/irreversible external impact) → `replied` citing signal (or `fixed-differently` if narrowing prompt/doc materially helps).
- **Reverses intentional design** (requires explicit intent artifact + sound tradeoff, not code alone) → return to settled decision/authorization; `needs-human` only when intent/permissions/product answer is unknown.
- **Zero real benefit** (cosmetic preference) or **code-answerable question** → `replied`.
- **Unbounded risk** (hot path/boundary/thinly tested) or **product/business question** → `needs-human`.

## Outdated Threads (`isOutdated=true`)

Check `line` → `startLine` → `originalLine` → `originalStartLine`; if unresolved, extract one anchor (symbol/identifier/phrase) and search the **same file** once (never other files): found → re-evaluate & pass resolved anchor; not found for in-place code → `not-addressing`; not found and comment suggests relocation → `needs-human`.

## Reply Templates & Typed `needs-human` Residual

Quote only the specific sentence addressed:
- `replied`: `> [quote]\n\n[Direct answer / design rationale / why no change]`
- `not-addressing`: `> [quote]\n\nNot addressing: [reason + evidence]`
- `declined`: `> [quote]\n\nDeclined: [specific harm]`
- `needs-human`: natural author-voiced acknowledgment (no AI boilerplate) + one typed residual preserving all owned sources (unique `(kind, id)` pairs, one authoritative URL per owned thread, empty `thread_urls` only without thread sources, non-empty or `null` recommendation):

```yaml
type: "needs-human"
sources:
  - id: "<stable fetched source ID>"
    kind: "thread | comment | review | check | currency"
decision_context:
  quoted_feedback: "<specific concern as quoted data>"
  investigation: "<inspected code + findings with locations>"
  decision_reason: "<ambiguity or risk requiring decision>"
  options:
    - option: "<concrete choice>"
      tradeoff: "<gain and loss>"
  recommendation: null
thread_urls:
  - "<authoritative URL for each owned open thread>"
```
Remote replies, edits, reruns, or head movement trigger re-evaluation—they are never a human answer or new authority. Ordinary mode renders this under `## Needs your decision`; `mode:pipeline` follows `references/pipeline-mode.md`; `mode:pipeline-return` returns it before any remote write.
