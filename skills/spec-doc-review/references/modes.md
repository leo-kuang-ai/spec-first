# Mode Detection And Interactive Delivery

## Interactive Mode Rules

- **Pre-load the host blocking question tool once eagerly** at the start of Interactive work (via host tool-discovery primitive when deferred; skip if already loaded).
- **Numbered-list fallback** applies ONLY when no blocking question tool exists in the active tool list or a real question call errors (pending schema load is NOT a fallback trigger). Never slip a user-decision question past as narrative prose.

## Phase 0: Detect Mode

Strip recognized flag tokens (`mode:*`, `mutation:*`, `output:*`, `roster:*`, `depth:*`) before resolving the remaining document path for Phase 1:

| Flag | Meaning |
|------|---------|
| `mode:non-interactive` / `mode:headless` | Non-interactive delivery (envelope uses `headless`). |
| `mutation:report-only` | Explicit zero-write review (valid for Markdown, HTML, ambiguous/unwritable inputs). |
| `mutation:apply-fixes` | Explicitly authorizes bounded reviewer-owned Markdown fixes for this run (never commit/landing). |
| `output:json` | Emit single bare JSON envelope. |
| `roster:lite\|standard\|full` (`depth:lite\|full` aliases) | Budget profile (default `standard`; `roster:` wins if both appear). |

**Exact machine-facing error contracts (emit verbatim, never translated/rephrased/escaped):**
- `mutation:` and `output:` accept ONLY `mutation:report-only`, `mutation:apply-fixes`, and `output:json`. Duplicate tokens, multiple `mutation:*`/`output:*` tokens, or unsupported values fail closed before reading the document with ONLY: `Review failed: flag-conflict-or-unsupported` followed by the conflicting token names and nothing else.
- `headless-missing-path` and `missing-document` errors (`references/document-intake.md`) each occupy the entire final message alone with no extra explanation or next-step list.

**Three orthogonal run-local settings:**
- `requested_mutation`: `report-only` | `apply-fixes` (only when exact token present), else `default-report-only`.
- `output_mode`: `json` (only on `output:json`), else `text` (changes rendering only; grants zero mutation/dispatch/producer/commit authority).
- `delivery_mode`: `headless` on `mode:non-interactive`/`mode:headless`, else `interactive`. Headless never upgrades `default-report-only` to writes, never asks blocking prompts, and ends Phase 5 with `Review complete`. Interactive mutation references load ONLY after Phase 1 resolves `mutation_policy: markdown-write`.
