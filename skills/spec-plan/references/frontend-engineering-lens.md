# Frontend Engineering Planning Lens

Load when creating or materially changing a user-visible page, form, navigation path, shared component behavior, async UI state, responsive layout, or accessibility contract (including CSS edits affecting contrast, focus, breakpoints, motion, or state). Do not trigger for backend/type/fixture/non-visual token-only edits, pure visual polish (`spec-polish`), or diff-time bugs (judge from user-visible behavior, not file extension).

## Minimum Plan-Time Decisions (Proportional to Risk)

- **Component boundary & reuse:** Existing design-system/component owner, reusable pieces, local state owner, justification for any new component boundary (respect current project framework/design system — never impose rigid cross-project CSS/ARIA templates).
- **State matrix & async safety:** Applicable initial/loading/success/empty/error/permission/retry/offline/concurrent states, transitions, and pending/cancel/cleanup/duplicate-click/late-response/unmount-remount/network-failure behavior (state what is user-visible and whether repeats block/allow/coalesce; never prescribe specific hooks/libraries).
- **Accessible interaction & responsive behavior:** Semantic roles, keyboard path, focus order/restoration, label/help/error announcements, contrast, reduced-motion, key viewports, reflow, overflow/touch targets, and breakpoint/container bounds.
- **Runtime verification:** Which routes/states need browser/runtime/race proof vs unit/component checks, and the claim ceiling when unrun.

## Owner & Failure Boundaries

- `spec-plan` owns pre-implementation frontend contracts; `spec-polish` owns visual iteration; `spec-test-browser` owns browser execution; `spec-dogfood` owns branch/PR flow QA; `julik-frontend-races-reviewer` owns diff-time lifecycle/timer/async/cleanup races; frontend-quality reviewer owns diff-time a11y/state/responsive findings. Never invent a public `spec-frontend` skill or execute browser/polish/review work here.
- Missing design artifact, runnable route, browser capability, or component source -> record ref, owner, reason, and narrowest substitute check; never claim unrun visual/a11y/runtime passes.
