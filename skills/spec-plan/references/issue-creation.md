# Issue Creation (On-Demand)

Load from `references/plan-handoff.md` only when the user explicitly selects **Create Issue**.

1. **Identify tracker from active instructions in context** (`project_tracker: github|linear|...` or documented convention; do not open instruction files unless context lacks them — e.g., fresh subagent — in which case check `README.md`, `CONTRIBUTING.md`, `.github/` templates, or repo tracker URLs).
2. **Create via reachable interface:** Actively run host tool-discovery (e.g., `ToolSearch`) for connectors/MCP before assuming absence (missing CLI/env != unavailable). Never print secrets when using direct APIs; send plan body from disk.
   - **GitHub:** `gh issue create --title "<type>: <title>" --body-file <plan_path>`.
   - **Linear:** Prefer Linear connector/MCP -> documented direct API/GraphQL -> documented installed/authed CLI.
3. **If unconfigured:** Ask via blocking question tool (chat fallback only if absent/erroring) with exactly 3 options: `GitHub`, `Linear`, `Skip` (rely on built-in free-form input for Jira/other rather than adding a 4th `Other` option that overflows 3-option tools). On choice, create via step 2 and offer to save lowercase `project_tracker: <key>` in root agent instructions (or its `@`-included target). On `Skip`, return to options.
4. **If unreachable:** Report a clear error and return to options — never silently create a local issue-plan file unless requested.
5. **After creation:** Display the issue URL and ask via blocking question tool whether to proceed to `/spec-work`.
