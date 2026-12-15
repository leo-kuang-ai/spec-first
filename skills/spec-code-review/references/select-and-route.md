# Reviewer Selection And Routing

Read at Stage 3 together with `references/persona-catalog.md`, only after Stage 1c admits dispatch. Preserve the local roster and receipt gates; invoking an upstream Skill does not substitute for separate authorization.

### Stage 3. Choose coverage

Use `references/persona-catalog.md` as the roster and trigger list. Start with the full six, evaluate conditionals against the actual reviewed diff, and apply Stage 3c before announcing the team. Select by changed invariants, reachable consumers and failure cost. Path signals guide inspection. Confirm runtime impact and external consumers from direct evidence. Unknown counts cannot justify a reduction.

Treat changed persistence writes, event publication, retry/partial-failure behavior, and concurrency or ordering semantics as concrete data-mutation/external-boundary triggers for the adversarial lens. Do not require a framework-specific database or HTTP keyword. Selecting the lens does not authorize an external peer; the existing dispatch and receipt gates still apply.

**Security selection boundary.** Select `security` when the diff introduces or changes an agent/model/tool/web-content trust boundary, tenant/resource authorization, credentials, or a reachable dangerous sink such as shell, path, SQL, server-side URL, template evaluation, or privileged tool action. A schema-only compatibility drift belongs to `api-contract`; an unreachable dependency advisory or generic hardening idea is not a security finding. Require a concrete attack path before escalating a security concern, and do not use file extension or dependency-name presence as a substitute for that judgment.

**Frontend-quality selection boundary.** Select the internal `frontend-quality` persona when the diff changes a user-visible route, form, navigation, component public behavior, async loading/error/empty/permission/retry state, semantic HTML/ARIA, keyboard/focus, contrast, layout, responsive breakpoint, or motion behavior. This is a semantic activation judgment, not an extension test: CSS-only changes that affect contrast/focus/layout/responsive/motion activate it; backend-only, docs-only, type-only, fixture-only, and token-value-only changes that do not affect those visible semantics do not. It reviews current diff quality, not browser field behavior; timing/race findings remain `julik-frontend-races`, unsafe rendering remains `security`, test proof remains `testing`, and structural complexity remains `maintainability`.

**File-type awareness for conditional selection:** Instruction-prose files (Markdown skill definitions, JSON schemas, config files) are product code but do not benefit from runtime-focused reviewers. The adversarial reviewer's techniques (race conditions, cascade failures, abuse cases) target executable code behavior. For diffs that only change instruction-prose files, skip adversarial unless the prose describes auth, payment, or data-mutation behavior, or the change is itself a silent-pass verification mechanism (next paragraph — a CI/CD workflow is a config file but still gets the adversarial lens). Count only executable code lines toward line-count thresholds.

**Silent-pass verification mechanisms — adversarial fires on the guard itself.** When the change *is* a verification mechanism — CI/CD gating logic, merge-blocking checks, build/deploy steps, coverage/lint gates, or test infrastructure/mocks that could mask production — its risk isn't blast radius, it's fidelity: it can go green while the real thing is red, so the exact "can this false-pass?" lens must run. Select the local `adversarial` reviewer for such a change regardless of changed-line count and independent of the auth/data heuristics. The selection question: "If this mechanism is wrong, does it fail loudly or silently pass? A silent-pass guard gets the adversarial lens regardless of size." Scope guard: this fires on the *mechanism* (gating/CI/build/deploy/harness changes), not on ordinary per-feature test assertions — a unit test asserting business logic is the `testing` reviewer's job, not adversarial's.

For `previous-comments` require both PR metadata and `hasPriorComments: true`. Keep prior feedback limited to its own lens. Use `data-migration` for migration or schema artifacts, including explicit backfills, and add `deployment-verification-agent` only for risky operations on those artifacts. Name the artifact and operation in the selection reason. Migration tests alone do not qualify.

### Stage 3b: Discover project standards paths

For each changed path locate `AGENTS.md` and `CLAUDE.md` in its ancestor directories up to the root of the reviewed tree. Pass the governing file-to-path mapping in `<standards-paths>` to `project-standards`. The reviewer reads the paired files at the reviewed identity. In remote scope inspect that commit only and report unavailable standards.

### Stage 3c: Small-diff fast path (reduce the roster for trivial, low-risk diffs)

Keep the full roster for `depth:full` or any uncertainty. Lite requires **all** of the following.

- 1–39 executable additions plus deletions, zero uncounted files, no renames or Stage 1b path signals and eligible scope facts. A small code change mixed with Markdown, config, binary or other uncounted files needs full coverage.
- No content risk including permissions, payments, data mutation, external APIs, secrets, deserialization, crypto, concurrency, jobs, filesystem or process execution.
- No conditional reviewer selected. A tiny silent-pass check still needs the adversarial lens.

Lite runs the inline fast pass, `correctness-reviewer` and `project-standards-reviewer`. Record the reduction in Coverage. In default mode briefly identify planned reviewers and each conditional reason before dispatch. Keep model tiers internal. `mode:agent` reports the actual team only in its JSON. Peer selection requires separate admission under `references/cross-model-review.md`.
