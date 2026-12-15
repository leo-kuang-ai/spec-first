# Validation Pass And Applying Findings

Read with `finish-review.md` for dispatched reviews in both modes and before any default-mode apply. `mode:agent` skips only apply. Inline fallback uses shared finalization without a validator wave or apply.

### Stage 5b. Validate dispatched findings

Check each numbered survivor, including plan findings, against the frozen review scope. Use a fresh independent validator per claim with `references/validator-template.md` except for the mechanical case below.

If none survive, proceed to reporting. Prior reviewer status, consensus and launch acknowledgements cannot substitute for a collected result.

#### Collect evidence

1. Before launch save `finding_number` and `claim_sha256` from `--claims`. Add one private `dispatches` row per accepted job with that pair, unique real `job_id`, unique `validator` worker identity and terminal `outcome` (`completed` for a collected result). Set `coverage.validation.dispatched` to the exact launch count. Keep failed jobs in the count. Never infer launches from answers.
2. Validate the top 15 survivors in stable severity/confidence order, extending the budget to include every P0/P1. Keep the remaining P2/P3 as unresolved with the budget reason.
3. Use the Stage 4 scheduler and model rules. Supply the counterevidence format below and give each read-only validator these inputs.
   - The finding's title, severity, file, line, suggested_fix, original reviewer name, and confidence anchor
   - `why_it_matters` from the associated detail file or full in-band return. When unavailable check the cited code and disclose the gap.
   - The reviewed diff or the same staged path and applicable rule references
   - When task mode is active, the same task-scope bundle and file-isolation labels supplied to reviewers; validators must validate the finding against the cited task bundle rather than the full working-tree diff
   - The exact `<pr-scope-mode>` and immutable `<pr-head-ref>` or `<branch-head-ref>` when available. Missing remote refs allow diff-only inspection.
   - Target and access to cited source, callers, guards and history, using only staged blobs for index review. In remote scope read only the reviewed revision via `git show <head>:<path>` or supplied hunks.
4. Bind each terminal `{status, protected_subject, reason}` to the saved pair, `job_id` and `validator` in `validations`. Verify the worker differs from every contributor. Keep late, mismatched, missing or reused results unresolved. Legacy independent records without launch evidence require fresh validation.
   - `confirmed` requires evidence of the defect. Preserve its severity, confidence and route.
   - For a protected `rejected` result verify the refutation at this revision. Require `counterevidence` with `kind` and `ref`: `source` (path:line), `commit` (full OID), `guarantee` (also version and configuration) or `test` (also revision, runtime, configuration, trigger, assertion and observed result in `observed`). General green checks are insufficient.
     Determine protection semantically. Keep the owner’s established subject if the validator omits it or disagrees. Resolve conflicts before forwarding a rejection, otherwise leave the item unresolved.
   - `unresolved`: retain claim, original severity/confidence, and missing evidence; set `autofix_class: advisory`, `owner: human`; exclude from fix queue; explicitly indicate a verification gap in the report/JSON. When P0/P1 or material protected risk is not resolved, the verdict is `Not ready`, and no defect is deemed proven or safely excluded.
   - Treat missing or malformed output, old `validated` booleans, budget limits, timeouts, unavailable files or failed dispatch as gaps. Record the specific reason and preserve the issue.
5. Reconcile dispatched, confirmed, rejected, unresolved, direct and over-budget counts and reasons against the final result. Keep private worker receipts separate from public findings.

#### Direct evidence

Direct inspection can establish a mechanical fact. Check the quoted code and any applicable rule in the reviewed revision before deciding whether the exception applies.

- **P0/P1, any anchor:** the per-finding validator wave is **required**; direct verification only *complements* it, never replaces it.
- **Mechanical P2/P3 at 100** may use direct confirmation only when `first_evidence` exists at the stated location and itself entails the issue. Runtime effects, cross-file reasoning, performance, concurrency and protected subjects require independent verification.
- **P2/P3 at 75** require an independent check.

For an eligible direct result use the pre-check pair, `validator: direct`, `mechanical: true`, `status: confirmed`, `protected_subject: null` and a concrete `reason`. Otherwise preserve the missing check.

Return to `finish-review.md` for final routing and pruning.

### Stage 5c: Act on findings (explicit apply only)

Read `references/apply-findings.md` only for default mode, explicit `mutation_policy: apply-fixes` and a non-degraded local reviewed tree. Require all three conditions.

The caller owns application in agent mode. Report-only, remote-only and degraded reviews never enter Stage 5c.
