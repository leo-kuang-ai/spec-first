# Validation Pass And Applying Findings

Read with `references/finish-review.md` for dispatched reviews in both modes and before default-mode apply (`mode:agent` skips apply; inline skips validators and apply).

### Stage 5b: Validate dispatched findings

Check every surviving numbered finding (including plan findings) against frozen scope via one fresh independent validator per claim (`references/validator-template.md`), except the narrow mechanical rule below. Zero survivors -> proceed to reporting. Prior reviewer status, consensus, and launch acks never replace a collected result.

1. Save `finding_number` + `claim_sha256` from `--claims` before launch; record one private `dispatches` row per accepted job (`finding_number`, `claim_sha256`, unique `job_id`, unique `validator`, terminal `outcome: completed` when collected); set `coverage.validation.dispatched` to exact launch count (include failed jobs; never infer from answers).
2. Validate top 15 survivors in severity/confidence order, extending budget for all P0/P1; excess P2/P3 stay `unresolved` with budget reason.
3. Use Stage 4 scheduler/model rules. Pass read-only validator: finding fields, `why_it_matters` (disclose if absent), reviewed diff/staged path, applicable rule refs, task-scope bundle/isolation (when active), `<pr-scope-mode>` + immutable remote head ref (when remote), and scope-matched read access (staged blobs for index; `git show <head>:<path>` or hunks for remote).
4. Bind `{status, protected_subject, reason}` to saved pair, `job_id`, and `validator` in `validations` (worker must differ from all contributors; late/mismatched/reused/legacy records stay unresolved):
   - `confirmed`: defect evidenced; keep severity/confidence/route.
   - `rejected` (protected subject): require structured `counterevidence` (`kind`, `ref`: `source` path:line, `commit` OID, `guarantee` + `version`/`configuration`, or `test` + `revision`/`runtime`/`configuration`/`trigger`/`assertion`/`observed`; generic green suite fails). Classify protection semantically; keep owner's subject on omission/conflict and leave unresolved conflicts unrejected.
   - `unresolved`: keep claim + gap, set `autofix_class: advisory`, `owner: human`, exclude from queue; unresolved P0/P1 or material protected risk forces `verdict: Not ready` (treat malformed output, legacy `validated` booleans, timeouts, budget caps, inaccessible files, or dispatch failures as gaps).
5. Reconcile dispatched/confirmed/rejected/unresolved/direct/over-budget counts against finalized output; keep receipts private.

**Direct evidence exception:** P0/P1 (any anchor) and P2/P3 at 75 require independent validators. Mechanical P2/P3 at 100 allow `validator: direct`, `mechanical: true`, `status: confirmed`, `protected_subject: null` ONLY when `first_evidence` at cited line alone entails the issue (no runtime/cross-file/perf/concurrency/protected-subject reasoning).

### Stage 5c: Explicit apply only

Load `references/apply-findings.md` ONLY when ALL hold: default mode, explicit `mutation_policy: apply-fixes`, and non-degraded local tree. Agent, report-only, remote-only, and degraded reviews never enter Stage 5c.
