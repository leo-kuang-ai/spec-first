# Plan Handoff

Load **only after** initial plan write and Phase 5.3 confidence check finish; re-read immediately before final delivery, caller return, or acting on a user selection (if unavailable, preserve artifact and return entrypoint blocked envelope).

**Context facts adapter:** `spec-plan` adapts only its own unified plan and review envelope (`context_facts_adapter/v1`: `owner: spec-plan`, `source_identity`, `source_refs`, `freshness`, `artifact_type`, `limitations`). Deterministic helpers compute hashes/metadata only — never planning adequacy or readiness. Do not reuse `spec-write-skill`'s inspector as a workflow-wide owner.

## 5.3.8 Document Review

If an unresolved behavior/feel question needs human experience, invoke throwaway `spec-prototype` seeded with this plan (never enters production; no Proof/external upload).

Run `spec-doc-review` **headless** for both formats (mandatory after confidence check):
- `OUTPUT_FORMAT=md`: `mode:headless mutation:apply-fixes <plan-path>` (`mutation_policy: markdown-write`; bounded Markdown fixes; commit/landing stay separate).
- `OUTPUT_FORMAT=html`: `mode:headless mutation:report-only <plan-path>` (`mutation_policy: report-only`, `fixes_applied: 0`, full structural/semantic roster).

Capture: `mutation_policy`, `review_status`, `fixes_applied`, `producer_fix_candidates`, `proposed_fixes_count`, `decisions_count`, `fyi_count`, `p0_p1_actionable_count`, Coverage, Limitations.

- **Unavailable/prohibited review — explicit degraded exit:** Check invocation authority first (if prohibited -> do not probe; `reason_code: dispatch_authorization_missing`). Otherwise check host Skill-invocation capability once. If unavailable/disabled, run **one** bounded producer self-review on the in-context draft/outline/diff + deterministic metadata/path/structure checks (no full re-read, no second pass) and emit: `review_source: producer-self-review`, `review_status: degraded`, `reason_code` (`dispatch_authorization_missing` | `spec_doc_review_capability_unavailable` | `worker_capability_unproven`), `independent_review: not_run`, actual `fixes_applied`, known findings, and capability limitation (unknown reviewer counts stay unknown, never `0`). Never describe this fallback as `Review complete` or `Doc review clean`.
- **HTML producer-owned closure:** `spec-doc-review` never patches HTML. For uniquely determined source-backed `producer_fix_candidates` (no Product Contract change), `spec-plan` may run **full HTML recompose** + headless report-only re-review (max **2** cycles after initial review; never local string/DOM patch). If a launch-blocking P0/P1 or `review_status: incomplete` remains, fully recompose HTML into valid `artifact_readiness: requirements-only` (keep Product Contract + IDs; remove Planning Contract/Units/Verification/DoD; suppress `spec-work` and goal handoff; never flip metadata while leaving implementation sections).
- **Pipeline mode:** Always `md`. Run `mode:headless mutation:apply-fixes` (or degraded exit if unavailable), resolve known P0/P1 before returning, and return directly to caller without menu.

## 5.3.9 Final Checks & Cleanup

Re-evaluate implementation eligibility strictly from the **final** review iteration (never carry forward prior readiness). Any unresolved product behavior, permission, acceptance, or load-bearing architecture blocker — or `incomplete` review leaving them unverified — pauses `spec-work` and native goals and downgrades the unified plan to valid `artifact_readiness: requirements-only` (preserving Product Contract text/IDs; removing implementation-only sections; if producer cannot safely update, explicitly invalidate old readiness and return blocked). Non-blocking suggestions hand over with the plan without blocking.

Confirm: plan improved specifically (not just longer); planning boundary intact; origin preserved; **enrichment Product Contract region is byte-identical** after write/deepening/review fixes (if drifted, block and restore from captured baseline — or leave blocked if concurrent external edits exist; never claim preserved). Clean up OS-temp deepening scratch dir if used (or note location).

## 5.4 Post-Generation Options & Delivery

- **Path format:** Explicit caller return protocol wins; default interactive chat uses absolute paths; plan body keeps repo-relative paths.
- **Review summary line:** Distinguish `review_source` first (`review_status: degraded` -> report producer self-review only + `independent_review: not_run` + actual fixes/limitations; never enter `Doc review clean`). For independent review: e.g., `Doc review applied 3 fixes. 2 decisions, 1 proposed fix, 4 FYI observations remain (1 at P1).` or `Doc review clean — no fixes needed.` (HTML: explicitly name `report-only`, `0 fixes applied`, and real candidate/decision/FYI counts).
- **Plan-only vs authorized execution:** For plan-only requests, deliver plan + summary and finish (menu is optional, never a completion requirement). When the user explicitly authorized planning + implementation, verify `status: active` (MD), `artifact_readiness: implementation-ready`, `execution: code`, and real Plan Mode permission, then hand off directly to `spec-work` or the prior executing caller (not the planner session itself). Without a skill-invocation primitive, load the canonical `spec-work` source from the installed package or user-confirmed canonical source — **never** substitute another host's generated mirror (e.g., `.agents/skills/spec-work`). If no viable execution path exists, report the blocker/recovery path and edit no code. Pipelines return directly to caller.

**Interactive menu (only when user choice is needed; renumber visible items 1–N):**
*"Plan ready at `<absolute path to plan>`. What would you like to do next?"*
1. **Start `/spec-work`** *(recommended — only option carrying this marker)* — show only for `implementation-ready` + `execution: code`. Classify artifact first; invoke `spec-work` with plan path (only `spec-work` shipping tail transitions Markdown `active -> completed`; Return-to-Caller returns a candidate). Fallback prompt tells executor to map headings and read Goal Capsule, Verification Contract, DoD, and active U-IDs.
2. **Run as a goal** — show only for `implementation-ready` + `execution: code` when an observed goal tool or documented user command exists (verify creation/inspection/completion separately; never infer by host name) -> load `references/goal-handoff.md` (`spec-work` does not also run).
3. **Decide on the review's open items** — show **only** when `mutation_policy: markdown-write` AND `proposed_fixes_count + decisions_count > 0` (hide for FYI-only or HTML/report-only) -> run `spec-doc-review mutation:apply-fixes <plan-path>` interactively, then refresh menu.
4. **Create Issue** -> load `references/issue-creation.md`.
5. **Open in browser** *(render only when `OUTPUT_FORMAT=html`)* -> open via OS primitive (`open`/`xdg-open`/`start`) or print absolute path, then return to menu.

**Follow-up inputs:** Ordinary review requests -> `spec-doc-review mutation:report-only <plan-path>` (no inherited write authority). Explicit review+edit -> MD `mutation:apply-fixes`, HTML report-only + producer full recompose. Arbitrary free text is never write permission.
