# <Large Requirement Name> Split Summary Index

Use **only** after the current user confirms split boundaries. Provides navigation, overall scope, and cross-child contracts — carries no detailed Requirements, Acceptance, or tasks. Frontmatter uses `document_role: split-summary` from `references/prd-output-template.md`; never declare ready in this index.

## Demand Panorama & Overall Boundary

Outline problem, target users, business outcomes, involved surfaces, split rationale, and shared rules (`In Scope`, `Non-Goals`, shared defaults, shared terminology source, shared data/permission boundaries, unified release constraints).

## Child PRD List & Cross-Document Dependencies

| `child_id` | Document | Independent business outcome | In Scope / Non-Goals | Primary surface | Status / Blocker |
| --- | --- | --- | --- | --- | --- |

Each child PRD enters `spec-plan` independently with its own Requirements, Acceptance Examples, Scope Boundaries, Evidence, and readiness receipt.

| From child | To child | Product dependency (not file/task order) | Changes WHAT? | Impact if unmet | Source / Decision |
| --- | --- | --- | --- | --- | --- |

## Shared Rules, Cross-Child Acceptance, And Open Candidates

- **Source of truth & shared rules:** `Item | Source-of-truth | Consumers | Conflict rule | Child refs`.
- **Cross-child E2E acceptance (module acceptance stays in child PRDs):** `AE-X01 | Scenario | Involved children | Overall observable result | Negative protection`.
- **Cross-child open candidates** (authoring aid; promote real open gaps to canonical `Outstanding Questions`): `Candidate gap | Affected children | First source check | Recommended answer / Reason open`.
- **Handoff:** Not an implementation plan; planning starts from concrete child PRDs retaining parent/split trace; a child never claims ready via this index.
