# Grounding Validation (Phase 2.45)

Validates candidate claims before they become permanent knowledge: a deterministic mechanical pass (`scripts/validate-doc-claims.py`) plus a semantic pass (Full & headless). Every flag is **adjudicated** (fix, annotate historical, or confirm intentional)—never auto-rewritten or auto-passed.

## Ground-Truth Trees

- **Code-behavior claims** (enums, statuses, limits, defaults) verify against the **bound source tree** (full commit ID or working-tree paths + SHA-256 digests).
- **Merge-state claims** ("fixed in #N", "landed", "shipped") verify against **remote truth**: `gh pr view` primary, local git reachability fallback. Run `git fetch --quiet` ONLY when separately authorized (`references/assembly.md`); otherwise use local refs, keep unconfirmable claims only with an as-of qualifier (`"as of this writing"`), and record degraded verification.

## Step 1: Mechanical Flags Adjudication

Invoke with `--repo-root <target-repo> --target-path <final-learning-path>` (plus `--source-ref <commit-id>` when bound to a commit). Exit 0 means zero mechanical flags (never semantic approval). Without usable Git context, filesystem/link/scaffold checks still run while Git path/SHA checks report degraded/unverified. Review advisory `NOTE` hex IDs too (including in Lightweight mode)—explicit commit cues make unresolved hashes `FLAG`s, while other hex IDs stay `NOTE`s.

| Flag | Resolution |
| --- | --- |
| Path not found anywhere | Fix typo/citation or remove claim |
| Path missing locally, exists upstream | Verify upstream; annotate if local presence implied |
| Path removed/renamed by this fix | Ensure surrounding prose marks it historical (`"removed by this fix"`, `"pre-fix state"`) |
| `FLAG` unresolved SHA / `NOTE` hex | Verify if used as commit claim; fix, soften, or drop |
| SHA reachable from `HEAD` only or rebased-away | Replace with PR number |
| SHA reachable from upstream only | Keep with temporal qualifier; verify landed claim via `gh` |
| Scaffold (`Learning N`, `{{…}}`) or broken relative link | Always fix |

If the script is unresolvable, run the same checks manually and disclose in output. Re-run after any body edit until clean or all remaining flags are confirmed intentional.

## Step 2: Semantic Validator Prompt (Full & Headless; Skipped in Lightweight)

Dispatch one read-only generic subagent (mid-tier model when supported) or run inline (non-independent) covering the learning candidate + any `CONCEPTS.md` candidate edits:

```text
You are a read-only grounding validator for permanent documentation. Never edit files.
Inputs: bound source commit ID or working-tree SHA-256 digests, candidate doc, CONCEPTS.md candidate entries (if any), and mechanical staleness context (<INFO line or "none">).
Check three categories (ignore session narrative and style):
1. CODE-BEHAVIOR CLAIMS — locate defining source at the bound commit/digest (flag missing objects or drifted digests) and quote file:line. Verdict: verified | contradicted | unverifiable.
2. MERGE-STATE CLAIMS — primary: `gh pr view <n> --json state,mergedAt,baseRefName`; fallback: git reachability from upstream default branch. Verdict: verified | contradicted | degraded (offline/no gh).
3. INTERNAL COMPLETENESS — verify countable assertions ("three root causes", "all N consumers") against substantiating items. Verdict: complete | short (M of N).
Return one entry per claim: claim (verbatim) | category | verdict | evidence (quote + file:line or command output) | suggested edit (non-verified only).
```

**Apply verdicts:** `contradicted` → fix using quoted source; `unverifiable` (behavior) → soften/attribute (`"per this session's conclusion…"`) or drop; `degraded` (merge-state) → keep with as-of qualifier + report degraded; `short` → complete or correct count.

## Reporting

When external invalidation dependencies exist, also verify `invalidation_condition` names observable changes and a read-only check (if unreachable, report unverified; never equate issue closure/merge with release/local adoption; keep repo-mutating steps in body). Emit a one-line `Grounding:` summary (flags adjudicated, claims verified/softened/corrected, degraded status if any).
