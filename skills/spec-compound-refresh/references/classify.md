# Phase 2 & 3: Classification and Decision Gates

Assign one outcome per doc (`Keep`, `Update`, `Consolidate`, `Replace`, `Delete`, `Stale`) strictly within evidence bounds.

## Evidence & Normative Rules

- **Descriptive drift vs implementation conflict:** Verified current code governs descriptive facts. Normative guidance supported by a contract, test, owner decision, or incident reasoning stays valid even if code diverges — preserve the rule and report a **potential implementation regression** without editing product code.
- **Unverifiable claims:** External facts or operational constraints without in-repo witnesses are preserved with a disclosed verification gap — never stripped or stale-marked solely for lack of local confirmation.
- **Named guidance conflicts:** If a knowledge-track doc cites a conflicting `SKILL.md`/runbook/instruction rule, quote both sides and cite which current code follows; recommend updates under `Recommended` without editing guidance files.
- **Relocations & splits:** Headless relocation requires frontmatter/dir disagreement, unambiguous content proof, an existing target category, and mechanically rewritable in-repo links. Splits are always `recommend-only` in headless mode.

## Action Criteria (`Keep/Update/Consolidate/Replace/Delete/Stale`)

- **Keep:** Accurate as written (no write), or stale marker ready to clear via `Keep Flow` when independent evidence restores applicability. Add `last_refreshed` only alongside substantive edits.
- **Update:** Core guidance remains valid; paths, symbols, links, or metadata drifted cleanly.
- **Consolidate:** Docs overlap heavily and both are materially right; merge unique details into the canonical doc and delete the subsumed doc (`Delete, don't archive`).
- **Replace:** Old recommendation no longer governs and codebase evidence suffices to write a trustworthy successor. If drift is clear but evidence is insufficient for a safe successor, prepare a `Stale` candidate (`status: stale`, `stale_reason`, `stale_date: YYYY-MM-DD`).
- **Delete:** Permitted **auto-delete** requires ALL three: (1) referenced implementation is gone or doc is fully superseded/redundant, (2) problem domain is gone or canonical doc preserves every specific piece of guidance, and (3) inbound markdown links checked via host content-search tools (filename slug query + surrounding context) are absent or unambiguously **decorative**.
  - **Substantive** inbound citations ("see X for Y" with no inline Y) redirect `Delete` to `Replace` or narrowed `Keep`.
  - **Unclear/mixed** citations preserve the doc and block deletion.

## Decision Interaction (Phase 3)

- **`mode:non-interactive` (Headless):** Ask no questions. Prepare unambiguous `Keep`/`Update`/`Consolidate`/auto-`Delete`/verified `Replace` (and evidenced `Stale`); report ambiguous cases and worth cuts under `Recommended`. Generate counts strictly from verified publication.
- **Interactive:** Apply obvious `Keep`/`Update`/auto-`Delete`/clear `Consolidate` directly. Ask **one multiple-choice question at a time** (recommended option first + 1-sentence rationale) via the host's blocking question tool when ambiguous, replacing content, or facing non-auto-delete/unclear canonical choices. Never ask whether product bugs should be fixed.
