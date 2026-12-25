# Design-Source Evidence

Trigger-only reference: load only when UI-facing input (App, H5/PC, Admin, visual/layout/copy/form/nav/a11y) includes a design source (Figma URL, screenshot, exported design context, OCR, prototype/page-state notes, or design description). Never load for backend/CLI/workflow-only work unless UI acceptance depends on design facts. `spec-prd` extracts requirement facts only — PRD/Figma/code consistency audits stay outside `spec-prd`.

## 1. Evidence Flow & Mandatory Phase 1 Inventory

Run-local chain: `URL parse -> tool discovery -> auth/access probe -> node-level fetch or degraded reason -> design-WHAT extraction -> code/owner reconciliation -> PRD write targets / Planning Recheck`.

Build `design_source_inventory` during Phase 1 before the first durable write (denominator must include explicit input refs, accessible Figma nodes, and design-dependent states such as secondary/detail/loading/empty/error/failure states — never omit unread design-dependent nodes):
- Per item: `source_or_node`, `read_status` (`read|unread|degraded`), `affected_prd_write_targets` (`Interaction Requirements | Use Cases | Acceptance Examples | Evidence And Assumptions | Planning Recheck | Outstanding Questions`), `extracted_design_what` (entry, screen/state, copy, empty/loading/error, permissions, i18n, a11y, confirm/cancel, acceptance), `evidence_level`, `unread_or_degraded_reason`, `readiness_consequence`, and `conflicts` (`owner_authority_needed: yes|no`).
- Emit `design_sources_read`, `design_sources_unread`, and `design_source_coverage`.

## 2. Advisory Posture, Tool Boundaries, And External Interface

- **Advisory until confirmed:** Fetched Figma/design context = `source-candidate` / `provider_untrusted`; screenshots/OCR = `source-candidate`; exports are bounded by export timestamp. Never present tool-fetched design facts as confirmed scope.
- **Blocking rules:** Unread design nodes that can alter UI structure, state, interaction, acceptance, or scope block `ready-for-planning` until read or explicitly owner-accepted (bound to Owner Decision Trace or `design_degraded_owner_acceptance_ref`, never a naked boolean). Design conflicts with requirements/owner/API/source-of-truth/fallback/analytics changing WHAT/acceptance/scope require `owner-answered` bound to that exact conflict (never `source-resolved`).
- **Optional tooling:** Never assume Figma MCP/Desktop/browser auth/OS tools exist, never install plugins from `spec-prd`, never write OS install commands or maintainer-local auth/team/account probes into contracts or PRDs. Degrade loudly to screenshots, local `figma-context:<path>`, reference-claims, or owner descriptions.
- **Headless / `validate` report-only:** Record `degraded_reason` and unresolved claims without blocking authoring; in `intent=validate`, keep read-only (never materialize screenshots/exports/provider JSON or local design files; record sanitized URL + unread consequence).
- **Run-local caller interface (prose only; keep raw URL/tool/auth probe trace internal):**
  `design_source: { source_ref, evidence_tag, extraction_status (fetched|degraded|not-run), degraded_reason, design_source_inventory, design_sources_read, design_sources_unread, design_source_coverage, extracted_design_what, affected_PRD_write_targets, conflicts.owner_authority_needed, reconciliation_needed }`.
