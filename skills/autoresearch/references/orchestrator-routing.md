# Orchestrator Routing

## Goal Archetypes & Advisory Classification

| Archetype | Trigger Keywords | Mode | Preset Pipeline |
|---|---|---|---|
| `ship-ready` | ship, release, deploy, publish, production-ready, merge | loop | probe, debug, fix, regression, ship |
| `optimize-metric` | improve, optimize, increase, reduce, faster, smaller, coverage, score | loop | plan, (classic loop), evals |
| `fix-broken` | fix, broken, failing, error, crash, bug, can't run, tests fail | loop | debug, fix, regression |
| `harden` | security, vulnerability, audit, OWASP, CVE, harden, lock down | loop | security, fix, security |
| `build-feature` | build, add, implement, create, new feature, acceptance test | loop | (acceptance-test derive), debug, fix, regression |
| `explore` | understand, explore, investigate, what does, how does, edge cases | loop | probe, scenario, plan |
| `document` | document, wiki, generate docs, explain codebase, write guide | dispatch | learn |
| `what-to-build` | what should I build, ideas, improvements, PRD, roadmap | dispatch | improve |
| `decide-design` | which approach, compare options, design decision, architecture choice | dispatch | reason |

`"<loaded-skill-dir>/scripts/orchestrate.sh" classify` emits advisory v1 JSON (`schema_version: 1`, `status`, `requires_semantic_judgment`, unordered `candidates[{archetype, mode, matched_keywords}]`) — never auto-commit candidates to state. The LLM reads the full request and resolves semantic archetype, mode (**Orchestration loop** when an external mechanical predicate verifies done; **Single-pass dispatch** when subjective/internal), and pipeline.

## Router Decision Table (`"<loaded-skill-dir>/scripts/orchestrate.sh" next-hop`)

First matching rule wins (reusing `handoff.json` / state signals without full re-runs):
1. `errors > 0` in last handoff -> `fix`
2. Regression `verdict: UNSTABLE` -> `regression`
3. `untested_gaps` non-empty -> `debug`
4. 3 consecutive unknown `units` counts -> `BLOCKED`
5. `pending_verify: true` -> `verify` (fresh independent adversarial check on held-out signal for `optimize-metric` / `build-feature`, preventing metric overfitting; never auto-approves human-gated `ship`)
6. Failed/blocked last hop without retry route -> `BLOCKED` (historical recovered hops do not permanently block)
7. Failed hop has retry route -> retry route
8. Success predicate met with none of the above pending -> `DONE`
9. Plateau detected (`orchestrate.sh plateau`, flat/oscillating `units` for N cycles, def `5`) -> `PLATEAU`
10. Remaining preset step -> next preset step
11. Preset exhausted, predicate unmet -> `regression`

`verdict` aligns cleanly: `verify -> PENDING-VERIFY`, `BLOCKED -> BLOCKED`, recovered/retry paths -> `INCOMPLETE`. `build-feature` uses monotone `green-assertion-count` TDD steps (never reverting clean compiling scaffolding; handing off oversized greenfield scope).

## Reference Preset Pipelines

- `ship-ready`: `probe -> debug -> fix -> regression -> ship`
- `optimize-metric`: `plan -> (classic loop) -> holdout-verify -> evals`
- `fix-broken`: `debug -> fix -> regression`
- `harden`: `security -> fix -> security`
- `build-feature`: `(acceptance-test derive) -> debug -> fix -> regression`
- `explore`: `probe -> scenario -> plan`
- Single-pass dispatch: `document -> learn`, `what-to-build -> improve`, `decide-design -> reason`
