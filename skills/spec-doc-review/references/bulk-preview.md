# Bulk Action Preview

Interactive mode ONLY (`mutation_policy: markdown-write`). **Entry guard:** if `report-only`, STOP and return the report-only envelope. Every preview item satisfies `references/rendering-floor.md`.

## Call Sites & Withdrawal Revalidation

Fires before execution at three sites: (1) routing option B (all pending actionable anchor `75`/`100` findings, header `Auto-resolve plan — N findings:`); (2) routing option C (all pending actionable findings under `Appending to Open Questions (N):`, header `Append plan — N findings as Open Questions entries:`); (3) walk-through option D (current + undecided findings, header `Auto-resolve plan — N remaining findings (K already decided):`).

**Withdrawal revalidation (before bucketing):** judge every in-scope finding against already-settled decisions (earlier walk-through answers or another finding's Apply in this same plan). Route resolved/contradicted findings to `Withdrawing (N):` instead of action buckets (staged-Apply withdrawals stay provisional and revert to unresolved scope if that Apply fails).

## Preview Format & Prompt

Omit empty bucket headers. Per-finding line (`~80 cols` max, consequence-first sentence from `why_it_matters`, falling back to title if malformed): `[<severity>] <section> — <one-line plain-English summary>`.

```text
<Path label> — <scope summary>:
Applying (N): ...
Appending to Open Questions (N): ...
Skipping (N): ...
Withdrawing (N): ...
```

Ask via host blocking question tool (pre-loaded per `references/modes.md`; numbered-list fallback ONLY when unavailable/errored):
- Stem: `The agent is about to apply the plan above. Proceed?` (B) | `The agent is about to append the findings above to the doc's Open Questions section. Proceed?` (C) | `The agent is about to resolve the remaining findings above. Proceed?` (walk-through D).
- Options: `Proceed` (execute plan -> batch Apply + `open-questions-defer.md` inline + R30 readback + unified completion report in `references/walkthrough.md`; per-item append failures use `open-questions-defer.md` failure path without halting rest of batch) | `Cancel` (zero state/disk changes; returns to routing question for B/C, or current finding for walk-through D).

**Edge cases:** if `append_available: false`, downgrade per-finding `Defer` recommendations in B / walk-through D to `Skip` with explicit preview note (`N Defer recommendations downgraded to Skip — document is read-only.`). `N=1` still uses grouped format + Proceed/Cancel.
