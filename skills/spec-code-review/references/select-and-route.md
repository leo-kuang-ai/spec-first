# Reviewer Selection And Routing

Read at Stage 3 with `references/persona-catalog.md` after Stage 1c admits dispatch (preserve local roster/receipt gates; upstream Skill invocation never substitutes for authorization).

### Stage 3: Choose Coverage

Start with the always-on six (`references/persona-catalog.md`), evaluate conditionals against the reviewed diff, and apply Stage 3c before announcing the team. Select by changed invariants, reachable consumers, and failure cost confirmed in direct evidence (unknown counts never justify reduction).

- **Blast-radius & One-Way Door routing:**
  - Non-empty `high_fanin_files` (or source-confirmed local `worktree` `project-graph` hub) -> `high_risk: true`, cancel `lite_eligible`, add `adversarial` + `api-contract`.
  - `cross_layer_seam: true` (>= 2 of `frontend`/`backend`/`data`) or SSR/RSC / Server Action (`'use client'`/`'use server'`) crossing -> cancel `lite_eligible`, select `fullstack-seam`, ensure `security` (client-trust/SSR), `api-contract`, and `testing` (mock-mirrored illusion) cover without duplicating seam findings.
  - `supply_chain_or_release: true` -> cancel `lite_eligible`, load `references/evolution-checklist.md`, evaluate `security` + `reliability`.
  - Load `references/evolution-checklist.md` for `api-contract` + `maintainability` on Trigger A (`one_way_door_flags` or `supply_chain_or_release`) or Trigger B (source-confirmed `project-graph`/`code-graph` cross-community edge). Surface `reviewability_warning` as non-blocking Coverage advisory.
- **Six blast-radius exploration scenarios (advisory only):** Use `code-graph`/`project-graph` ONLY in local `worktree` reviews with ready `setup-facts` (never infer readiness from dirs, never embed provider CLIs, never treat graphs as deterministic test gates; skip local graphs on `pr-remote`, `branch-remote`, and `target:index`; non-Git multi-repo queries only containment-validated selected child repo). Budget: <= 10s/query, <= 6 queries, <= 30s total; empty = no negative authority; timeout/error -> `graph_query_degraded` + source/`rg` fallback; every finding needs `Direct evidence:`: (1) implicit call chains/dynamic dispatch (`code-graph`); (2) small-diff high-fan-in hubs (`high_fanin_files` + `project-graph`); (3) cross-community boundary penetration (`project-graph` + `code-graph` + `evolution-checklist.md`); (4) code <-> contract/doc/host-config drift (`project-graph`); (5) 2–3 hop indirect consumer test gaps (`code-graph`); (6) multi-hop side effects/shared state (`code-graph` -> Stage 2b.1 counterexamples).
- **Conditional tie-breakers (trigger table in `references/persona-catalog.md`):**
  - `security`: reachable attack path across trust boundary/sink (schema-only -> `api-contract`; extension/dep name alone excluded).
  - `domain-state-integrity`: Select `domain-state-integrity` only when diff materially touches business state-machine transitions, billing/payments/ledger/quota/inventory mutations, idempotency keys, distributed locks, queue/webhook consumers, reconciliation jobs, or cross-store dual-writes (not stateless CRUD, pure UI/docs/config, or generic I/O retries).
  - `frontend-quality`: semantic activation for user-visible routes/forms/nav/async states/ARIA/keyboard/focus/contrast/layout/motion (CSS touching semantics qualifies; backend/docs/type/fixture/token-only excluded).
  - `adversarial`: persistence writes, event pub, retry/partial-failure, concurrency/ordering trigger locally (never authorizes peer). Markdown/JSON/config skip unless prose specifies auth/payment/data-mutation OR diff is a **silent-pass verification mechanism** (CI/CD gates, merge checks, build/deploy steps, lint/coverage gates, test harnesses/mocks able to go green while production is red — triggers regardless of line count; ordinary unit tests stay `testing`). Count executable lines only.
  - `previous-comments`: PR metadata + `hasPriorComments: true`. `data-migration`: migration/schema artifacts or explicit backfills (tests alone excluded); add `deployment-verification-agent` only for risky ops on those artifacts.

### Stage 3b & 3c: Standards Paths & Lite Roster

**Stage 3b:** Map ancestor `AGENTS.md`/`CLAUDE.md` files to changed paths in `<standards-paths>` for `project-standards` (remote reads reviewed commit only).

**Stage 3c (lite):** Full roster for `depth:full` or uncertainty. Lite requires ALL: 1–39 executable lines, 0 uncounted files, no renames, empty `one_way_door_flags`/`high_fanin_files`, `fanin_probe_degraded: false`, `cross_layer_seam: false`, `supply_chain_or_release: false`, no Stage 1b path signals, eligible scope facts, zero content risk (auth/payments/mutation/external APIs/secrets/deserialization/crypto/concurrency/jobs/fs/exec), and zero conditional reviewers. Lite runs inline fast pass + `correctness-reviewer` + `project-standards-reviewer` (record in Coverage). Default mode briefly announces reviewers/reasons (model tiers internal); `mode:agent` reports in JSON only. Peer admission follows `references/cross-model-review.md`.
