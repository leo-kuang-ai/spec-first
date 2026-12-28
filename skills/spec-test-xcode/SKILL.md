---
name: spec-test-xcode
description: "Build and test iOS apps on simulator using XcodeBuildMCP. Use after iOS changes or to verify app behavior and crashes; return observed build, screen, log, and human-check evidence."
argument-hint: "[scheme name or 'current' to use default]"
disable-model-invocation: true
---

# Xcode Test

Build, install, launch, and exercise the selected iOS app on simulator, returning a bounded `PASS`, `FAIL`, or `PARTIAL` result with screenshots, logs, source binding, and limitations. User-invoked only (`static Swift review != simulator testing`; testing never authorizes tool installs, source edits, commits, pushes, or PRs — only use existing authorization for accepted fixes).

## Required Reads

- Read [Setup and build](references/setup-and-build.md) before readiness probes, scheme/simulator selection, build, install, or launch (stop if readiness fails).
- Read [Test and report](references/test-and-report.md) before screen interaction, human checks, failure handling, summary, or cleanup (keep failures until a completed passing retest replaces them).

## Evidence & URL Boundaries

- **Source identity & binding:** Before the first build (and refreshed before every rebuild), record project/workspace path, scheme, simulator UUID, Git revision, and dirty-state/fingerprint context (non-Git or unavailable fingerprints remain explicit limitations). After the final build/test actions, recapture via the same method: `source-bound` ONLY on exact match (mismatch/missing forbids `PASS` -> `PARTIAL` or `FAIL`; revision alone cannot bind dirty trees).
- **Provider authority:** MCP readiness proves only server response, not build/launch/render; label `provider-confirmed` only for returned tool calls, keeping human/caller text `transcribed`. Never create `EVIDENCE.md` or cite unverified claims inside `verification-run-summary.v1` (omit unverified runs outside it with canonical command identity, provider, target, binding, freshness, and limitations). `PARTIAL` must list limitations and never becomes `PASS`.
- **`xcrun simctl openurl <device> <URL>` (fallback only):** Reject `file:`, `data:`, and `javascript:` URLs; allow credential-free loopback HTTP(S) only after showing the resolved URL. External HTTP(S) or custom schemes require explicit target/scheme/effect/device display and `url_open_authorization: authorized | missing` (missing returns `url_open_authorization_missing` with zero calls; build/test permission never implies this).
