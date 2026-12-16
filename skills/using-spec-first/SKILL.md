---
name: using-spec-first
description: Standalone entry governor for spec-first. Use before substantial work in a spec-first repo or when the user asks what to run next; choose one public `spec-*` workflow, standalone skill, terminal command, or Direct Lane. Do not use to reroute active public workflows or bounded workers, or for lightweight facts, current-context explanations, narrow lookups, user-supplied single-document cleanup, or clearly scoped low-risk edits.
---

# Using Spec-First

`using-spec-first` is a standalone entry governor, not a command-backed workflow. It selects one next entrypoint and yields control; it creates no workflow artifact. It is a semantic map, not a rigid state machine.

## Workflow Contract Summary

- **Input:** User intent, current workflow, artifact type, failure or environment signals, and project routing rules.
- **Output:** Hand control to one public workflow, standalone skill, command, or Direct Lane. The route map also defines `runtime-maintenance` and bounded source review.
- **Authority:** User intent and project source govern routing. Selection authorizes no downstream work, commit, or landing and creates no state.
- **Consumers:** The user, public workflows, standalone skills, and host entrypoints.

## Fast Paths

- Continue an active public workflow or bounded worker; do not restart routing.
- Direct Lane is for current-context explanations, lightweight facts, command-output explanations, narrow lookups, one user-supplied document, or one clearly scoped low-risk edit. If it expands to review, failure diagnosis, setup/runtime, architecture, governance, multi-file behavior, an unresolved goal, or a sensitive surface, stop and route again.

## Route Selection

Read [Public Route Map](references/public-route-map.md) for any request outside Fast Paths, an explicit route, or an answer to “what next?”. Select exactly one entrypoint and do not chain automatically. Route failures, regressions, flakes, errors, or fix requests to `spec-debug`; keep an active workflow’s feedback loop until scope is exceeded. Honor explicit routes: PR feedback to `spec-resolve-pr-feedback`, green-PR requests to `spec-lfg`, external adoption decisions to `spec-pov`, and cross-session handoffs to `spec-handoff`. Use `spec-runtime-setup` for missing required capabilities and continue in degraded mode when optional capabilities are unavailable.

Use loaded instructions and the route map for triggers, exclusions, and authority; description length alone proves neither truncation nor misrouting. Prefer readiness, failure, or review routes when they match, otherwise use intent and artifact type. At low confidence, ask at most one route-changing question, then wait.

For active work, announce `Entering <entrypoint>: <one concrete reason>` in the configured language. For recommendation-only, comparison, or next-step requests, return one recommendation, reason, and next action, then wait. When execution is explicitly requested, continue under existing authorization unless a route-changing fact or new side-effect authorization is missing.
Use the repository’s configured user language. Recommend a user-invoked standalone skill and wait.

```text
Recommended entrypoint: <spec-*, standalone skill, or terminal command>
Reason: <one concrete reason>
Next action: <one action the user can take now>
```

For the first substantive result, identify host, target, entrypoint, time, outcome, source, and unfinished work. A welcome, route recommendation, setup receipt, or file alone does not prove success. Do not create example files or automatically commit, release, or promote knowledge. The current owner retains existing authorization.

## Exit Boundaries

Hard exit gates cover mutation, verification claims, source/runtime, handoff/context reset, and knowledge promotion. A route match never authorizes an exit. Never claim verification or completion without traceable evidence, and never fabricate tests, refreshes, evals, or routing evidence. Modify source-of-truth surfaces, never generated host runtime; scripts/tools prepare deterministic facts while LLMs judge semantic adequacy.

Before project-intelligence use, runtime maintenance, scenario-fingerprint interpretation, worker dispatch, the Codex startup reminder, ordinary-context exclusions, handoff/context reset, knowledge promotion, or any parent multi-repo write, test, autofix, or commit, read [Conditional Routing Boundaries](references/conditional-routing-boundaries.md) and apply the matching section.
