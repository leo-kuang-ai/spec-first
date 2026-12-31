# Interface Design And Evolution Planning Lens

Load when adding, exposing, replacing, or evolving a durable interface (public API, CLI contract, event/message schema, shared type, cross-module protocol) used by independent consumers. Does not own diff-time drift (`api-contract-reviewer`) or trigger for private helpers/internal refactors with no observable contract change.

## Shared Contract Core & Branches

Record only load-bearing decisions (purpose, owner, named consumers; canonical artifact path/type/owner; protocol/input/output/error model; validation/authz/privacy links; compatibility/versioning/rollback posture; repo-native parser/contract-test owner):
- **Greenfield:** Define consumer-observable contract before implementation shape; bind target canonical artifact path/type/owner to its creating U-ID; define success/error/null/empty boundaries and verification owner (missing creation or verification owner keeps an Open Question and blocks `implementation-ready`).
- **Evolution:** Read the current canonical artifact directly; classify as additive, compatible behavior change, deprecating, or breaking (prefer additive optional while checking sentinel/default/ordering surprises). Breaking changes/removals use **replacement-first** (replacement + consumer migration before compatibility window, deprecation signal, rollback, removal condition) and require **zero-use evidence** (consumer search, telemetry, or owner inventory — "looks unused" is insufficient). Unreadable artifacts/missing parsers stay explicit limitations with unblock owners.

## Planning Contract Landing (`### Interface Contracts`)

| Field | Required Content |
| --- | --- |
| Interface / mode | Name + `greenfield` or `evolution` |
| Consumers | Current/target consumers (mark unknowns explicitly) |
| Canonical artifact | Repo-relative path, type, owner (bind greenfield to U-ID) |
| Contract summary | Protocol, input/output, error model, key boundaries |
| Compatibility | Additive/deprecating/breaking, window, replacement/rollback/removal |
| Verification | Repo-native parser/test owner, or `parser_unavailable` + reason, owner, unblock condition |

Never paste the full schema body into the plan (canonical artifact owns it). When no parser/test exists, record `parser_unavailable`, use narrowest substitute evidence, and limit claims (do not invent cross-format parser infra). Stop and return to plan owner if work needs a new public skill, duplicate canonical contract, cross-repo write owner, or unauthorized schema/runtime boundary.
