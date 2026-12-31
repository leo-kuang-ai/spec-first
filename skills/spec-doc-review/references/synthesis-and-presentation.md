# Phases 3-5: Synthesis, Presentation, And Next Action

Every human-facing finding must satisfy `references/rendering-floor.md` before surface layout applies.

## Phase 3: Synthesize Findings

Pipeline order: **Raised -> Consequence Admission -> (Confidence Gate | FYI | Dropped) -> Deduplicated -> Classified -> SafeAuto | GatedAuto | Manual | FYI**. Re-evaluate state at each boundary.

- **3.1 Validate:** Check each agent's JSON against `references/findings-schema.json`; drop items missing required fields or invalid enums (including pre-rename `auto`/`present`), noting malformed agents in Coverage only (keep validator diagnostics internal).
- **3.1b Admit by Consequence:** Admit only failures of agreed contracts in the document/references/active project conventions, supported wrong outcomes, or worthwhile avoidable work (judge omissions vs what a competent implementer derives; suppress preferences, restatements, harmless additions across ALL buckets; residuals need supported consequence + missing evidence). Zero findings is valid. Use semantic judgment, not keywords. Severity follows consequence, independently of confidence and `autofix_class`: `P0` = permanent data/money loss, corruption, or exploitable security failure; `P1` = core failure, crash, or wrong primary result; `P2` = bounded edge or secondary audit gap with core intact; `P3` = low-impact clarity issue causing minor misreading/lookup. **STOP:** in round 2+, read `references/synthesis-multi-round.md` now and apply R29/R30 before routing or mutation.
- **3.2 Confidence Gate:** Discrete anchors (`0`/`25`/`50`/`75`/`100`): drop `0`/`25` silently (emit `Dropped: N (anchors 0/25 suppressed)` footnote when `N > 0`); route `50` to FYI subsection regardless of `autofix_class`; pass `75`/`100` to classification.
- **3.3 Deduplicate:** Merge two findings ONLY when one correction resolves both (keep distinct harms separate; keep opposing remedies separate until 3.5). Retain all constituent sections/titles/evidence/sources, union evidence, preserve supported severity, re-evaluate confidence against combined evidence, and attribute to the strongest-evidence contributor (doc order tie-break). **STOP:** if any persona has >= 3 post-dedup findings, read `references/synthesis-premise-collapse.md` (3.3b).
- **3.4 Corroborating Evidence:** Reviewer count never raises an anchor; only new supporting evidence can. Call evidence independent only for separate observed reviewer contexts or verified independent peer (inline lenses are self-review; peer-only findings never get `safe_auto`). **STOP:** if opposing recommendations remain, read `references/synthesis-contradictions.md` (3.5) before 3.5b.
- **3.5b Lead Recommended Action (always-on, before 3.6):** Assign one producer-owned `recommended_action` (`Apply` concrete justified correction, `Defer` consequential unresolved gap/commitment, `Skip` real remaining user choice; remove rejected claims rather than proposing Skip). After 3.6/3.7, `Apply` without concrete `suggested_fix` becomes `Defer`. **STOP:** if any P0/P1 `manual` finding has a framing-level section AND premise-challenge signal, read `references/synthesis-chain-linking.md` (3.5c) before 3.6.
- **3.6 Promote Auto-Eligible Findings:** Peer-only findings stay ineligible for `safe_auto`. Promote `manual` -> `gated_auto` when codebase-pattern-resolved, factually wrong with derivable fix, missing standard security/reliability control, or framework-native API substitution; promote mechanically-implied completeness additions to `safe_auto` (single obvious addition) or `gated_auto` (substantive). Never promote scope/priority tradeoffs. **Strawman safeguard:** if `safe_auto` dismisses a plausible non-strawman alternative in `why_it_matters`, downgrade to `gated_auto`.
- **3.7 Route by Autofix Class & 3.8 Sort:**
  - `100` + `safe_auto` -> silent apply ONLY with `recommended_action: Apply` + `markdown-write` + `suggested_fix` (demote to `gated_auto` if no fix); `75` + `safe_auto` -> demote to `gated_auto`.
  - `75`/`100` + `gated_auto` -> walk-through with `recommended_action` (demote to `manual` if no `suggested_fix`); `75`/`100` + `manual` -> walk-through user-judgment framing.
  - `50` + any -> FYI subsection only.
  - Sort: `P0 -> P1 -> P2 -> P3`, errors before omissions, confidence desc (`100 -> 75 -> 50`), document order. **STOP:** if any persona submitted `residual_risks`/`deferred_questions`, read `references/synthesis-restatement-suppression.md` (3.9).
- **Protected Artifacts:** Discard any finding recommending deletion/removal of files under `docs/brainstorms/`, `docs/plans/`, or `docs/solutions/`.

## Phase 4: Apply And Present

User-facing text translates internal enums (`safe_auto` -> "fixes", `gated_auto` -> "proposed fixes", `manual` -> "decisions", anchor-50 -> "FYI observations").

### Enforce Mutation Policy

- **`markdown-write`:** apply only anchor-`100` `safe_auto` findings with `recommended_action: Apply` in one pass via host edit tool (never silent-apply anchor `75`/`50`); list every applied fix (section, change, reviewer) in the summary. For interactive `markdown-write` presentation, read `references/review-output-template.md`.
- **`report-only`:** zero document edits, zero Open Questions appends, no walkthrough/bulk preview (`fixes_applied: 0`); reclassify anchor-`100` `safe_auto` as `producer_fix_candidates` (caller owns recompose; never patch HTML or load `walkthrough.md`/`bulk-preview.md`/`open-questions-defer.md`).
- After any Apply, re-read the modified document and verify the original consequence and dependents using R30 in `references/synthesis-multi-round.md` before rendering completion, including round 1 and headless runs.

### Route Remaining Findings

Actionable `gated_auto`/`manual` findings (anchor `75`/`100`) enter the routing question ONLY when `delivery_mode: interactive` AND `mutation_policy: markdown-write` (zero actionable remaining -> skip to Phase 5).

**Structured envelope (`delivery_mode: headless` OR `mutation_policy: report-only`, no interactive prompts):**

```text
Document review complete.
delivery_mode: headless|interactive
mutation_policy: markdown-write|report-only
mutation_reason: caller-requested-apply-fixes|default-review-report-only|caller-requested-report-only|task-pack-derived-artifact|html-artifact|format-conflict-or-ambiguous|write-unavailable
review_status: complete|incomplete
task_pack_outcome: not-applicable | {review_result, task_pack_validity, deterministic_handoff, source_plan, reason_code, next_action}
fixes_applied: N
producer_fix_candidates: N
proposed_fixes_count: N
decisions_count: N
fyi_count: N
p0_p1_actionable_count: N
[Non-empty buckets: Applied N fixes / Producer-fix candidates / Proposed fixes / Decisions (nest Dependents under root) / FYI observations / Residual concerns / Deferred questions]
[Non-zero footnotes: Dropped / Chains / Restated]
Coverage: - <persona>: <counts or malformed/failed/partial>
Limitations: - <mutation/coverage/provider/evidence limits>
Review complete
```

Keep every scalar header field even when `0`; omit empty finding buckets. Non-task-pack renders `task_pack_outcome: not-applicable` (text) / `null` (JSON); task-pack follows `references/task-pack-review-lens.md` (`incomplete` / `blocked` / `passed`). Set `review_status: incomplete` when both always-on reviewers lack valid coverage and inline fallback failed (suppress clean verdicts). Tables must be pipe-delimited Markdown (`| col | col |`); in high-count mode (combined FYI + Residual + Deferred >= 5), collapse those three buckets to a count line + tight bullets without `Why` expansion.

### JSON Rendering (`output_mode: json`)

Emit ONE bare parseable JSON object (no fence, no external prose, no external `cost-shape:`/announcement/`Review complete`):
`{delivery_mode, output_mode: "json", mutation_policy, mutation_reason, review_status, task_pack_outcome, fixes_applied, applied_fixes, counts: {producer_fix_candidates, proposed_fixes, decisions, fyi, p0_p1_actionable}, producer_fix_candidates, proposed_fixes, decisions, fyi_observations, residual_concerns, deferred_questions, coverage, limitations, terminal_signal: "Review complete"}`.
For `document_type: task-pack`, `task_pack_outcome` is `{task_pack_validity, deterministic_handoff, source_plan, review_result, reason_code, next_action}`. Each finding retains `severity`, `section`, `title`, `reviewer`, `confidence`, `why_it_matters`, `suggested_fix`, and root/dependent links; `coverage` retains selected/skipped personas, cost shape, isolation, and outcomes.

## Phase 5: Return To Caller

- `output_mode: json`: single JSON object only (`terminal_signal: "Review complete"`).
- Headless / report-only text: structured envelope ending with `Review complete`.
- Interactive `markdown-write`: completion report after executed actions and readback (no second "Apply decisions" menu); honor caller destination or report unresolved next step without auto-launching another workflow (`task-pack` routes via `task-pack-review-lens.md`). Plan review never grants execution readiness.
- **Never:** rewrite the whole document, add undiscussed sections/requirements, create separate review files/metadata sections, or modify caller skills.
