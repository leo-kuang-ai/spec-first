# Test Matrix Taxonomy

Expand each changed flow flowchart across all relevant dimensions:
1. **Journeys:** Full user path (entry -> action -> result -> click-through destination -> side-effect aftermath like email/notification targets).
2. **Functional:** Headings, form validation, live links, round-trip persistence, console/network errors via browser owner, authz boundaries.
3. **Experiential & Persona Paper Cuts:** Copy clarity, UX fit, transitions, loading/feedback states, and per-persona friction (`paper cut` severity on passing flows).
4. **Edges & Cross-Cutting:** Empty states, long/zero/unicode boundaries, errors/offline recovery, double-submit/refresh, mobile+desktop widths, keyboard/focus a11y, adjacent regressions.

Map views, components, layouts (`homepage`), stylesheets (`visual`), controllers, helpers, and JS handlers to the actual routes exercising them, ordered in the scenario list by flowchart journey.
