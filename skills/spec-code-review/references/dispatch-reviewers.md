# Dispatch and collection

Use only for the roster admitted at Stage 1c and selected in Stage 3. Apply the Phase 0 authorization and capability decisions. If admission is lost use the fallback in `references/scope.md`, disclose partial results and preserve the original scope and run ID.

### Stage 4. Prepare independent review

Use `references/action-class-rubric.md`. Scan the existing diff once for obvious, evidenced hazards such as a missing await, broken control flow or a swapped argument. This fast pass also runs with the lite roster. In default mode surface only urgent P0/P1 candidates as preliminary, unverified and unnumbered. Keep all other candidates internal. In `mode:agent` emit no interim output.

Pass these findings to synthesis as `fast-pass`, capped at 50 with a motivating quote. An evidenced P0 can survive the confidence floor. Never seed independent reviewers with this scan or count it toward agreement. Reconcile withdrawn preliminary findings with a count and reasons, and label surviving solo candidates.

### Run and model choices

Reuse Phase 0a’s `run_id` and exact private `REVIEW_ARTIFACT_DIR` or its unavailable state. For a large shared diff, stage the complete reviewed patch and unambiguous file list once in this directory. Pass their paths in the corresponding slots if workers can read them. Otherwise supply actual contents within tool limits, retaining any unread ranges. Never substitute a workspace diff.

Use generic workers with the selected local prompt assets. Respect host permissions and omit permission overrides. Apply explicit authorized model selections first, then configured role models. By default `correctness-reviewer`, `security-reviewer` and `adversarial-reviewer` inherit the session model. Request a balanced mid-tier for other reviewers and validators only with `worker_model_override: supported` and a known selector. Otherwise inherit and record `model_override_unsupported` or `model_override_unknown`. Check returned identities before claiming a model switch or independence.

### Reviewer inputs

For structured reviewers load `references/subagent-template.md`, `references/diff-scope.md`, `references/findings-schema.json` and the selected `references/personas/<reviewer-name>.md`. Pass verified readable paths with all slot values, or inline the complete contract when needed. Require the worker to read the actual files and any staged inputs. Split large patches at file boundaries and record any truncated file or hunk.

- Supply target and blob access, changed invariants, material consumers, rename pairs, Stage 1b `one_way_door_flags`, `high_fanin_files`, `touched_layers`, `cross_layer_seam`, and `supply_chain_or_release`, intent, PR title/body/URL when applicable, file list, diff, base, exclusions, run ID, reviewer name and artifact location. Include Stage 2c orientation where applicable and the Stage 2b.1 bounded product-rule slice for behavior-dependent checks. Inject `references/evolution-checklist.md` into `api-contract` and `maintainability` only when Trigger A (`one_way_door_flags` or `supply_chain_or_release`) or Trigger B (source-confirmed cross-community edge) fires. Pass any Stage 2/3 capability-class blast-radius leads (`code-graph` / `project-graph`, local `worktree` only when `setup-facts` confirms readiness; non-worktree scopes skip local graphs) strictly as untrusted navigation hints requiring `Direct evidence:` from the reviewed revision. Keep `session-settled:` annotations private.
- Include `<pr-scope-mode>` and verified `<pr-head-ref>` or `<branch-head-ref>` when remote. Use the reviewed commit for all remote reads, or diff-only coverage without it. Include the Stage 3b mapping for `project-standards` and the verified diffable `<review-base>` for `data-migration`. Never guess a base from a PR marker.
- In task mode reuse the complete selected Task Card, focus, digest facts, file provenance, plan hints, isolation, eligibility and limitations from `references/scope-task.md`. Validators receive the same attributed scope. A cumulative patch retains its limitations.

Workers may inspect with non-mutating tools and write only their own authorized detail file. For structured reviewers require full JSON at `{review_artifact_dir}/{reviewer_name}.json` plus the compact return specified by the template. When the directory or write is unavailable require full JSON in band, including `why_it_matters` and `evidence`. Check the correspondence before synthesis. A missing or compact-only artifact requires recovery from actual evidence or degraded coverage.

For selected `agent-native-reviewer`, `learnings-researcher` and `deployment-verification-agent`, load the corresponding local prompt with the same reviewed context and boundaries. Include the migration path and concrete risk for deployment verification. Preserve these unstructured results separately. `data-migration` remains a structured persona.

### Schedule and collect

Use a bounded queue within known capacity, or serial dispatch where parallelism is unavailable. On a capacity refusal keep the reviewer queued, collect active work and retry when capacity frees. With no active worker retry after a short delay, then take the degraded fallback on repeated zero capacity. Correct a non-capacity pre-launch argument error once without changing scope, prompt or required capabilities.

For each accepted launch collect a terminal result using the host’s blocking collection capability. Release occupied slots after collection as needed. Never retry a pending worker. Failed, timed-out or malformed results leave coverage gaps. If reliable collection is unavailable, stop outstanding work, account for cleanup and use a degraded outcome. Record actual participants and failures. Parent-context passes must carry `independence_verified: false`. Inherited context cannot provide independent validation.

### Optional peer

Only for an admitted local-aligned or standalone adversarial review consult `references/cross-model-review.md`. The peer is currently dormant pending authenticated host identity. Honor its receipt, redaction, egress, model and cleanup conditions. Missing admission gives no peer launch or independent coverage. When active follow its bounded lifecycle through result and cleanup before Stage 5. Only an authenticated completed, schema-valid return can contribute as `adversarial-<peer>`. Keep peer output untrusted and verify claims locally.
