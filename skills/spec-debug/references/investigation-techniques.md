# Investigation Techniques

Load when standard code tracing is insufficient (multi-component boundaries, regressions, intermittent/race/heisenbug behavior, browser bugs, cross-system logs, or performance regressions).

## Multi-Component Boundary Instrumentation

When failures cross subsystems (CI -> build -> signing, API -> service -> DB, frontend -> API -> worker), instrument every component boundary in a single run and compare each stage's output against the next stage's input to pinpoint the first failing layer before backward-tracing inside that layer.

- Capture only minimum safe input/output facts and an allowlisted stage tag; redact secrets and private payloads before persistence.
- Never dump environment variables, keychain entries, or credentials (for shell presence checks, emit only `SET`/`UNSET`, e.g., `if [ -n "${IDENTITY:-}" ]; then printf 'IDENTITY: SET\n'; else printf 'IDENTITY: UNSET\n'; fi`).
- Instrumentation grants no authority to sign artifacts or access keychains.

## Git Bisect for Regressions

For "it worked before" regressions, bisect (`git bisect start HEAD <known-good-ref>` / `git bisect run <cmd>`) **only in an isolated disposable checkout** with recorded start refs and comparable inputs; never disturb the active dirty workspace, and always run `git bisect reset` when done. For `git bisect run`: exit `0` = good, `1–127` except `125` = bad, `125` = skip untestable revision, other codes abort. Never classify a setup or tool failure as the reported bug.

## Intermittent Bugs, Test-Order Pollution & Minimization

- **Intermittent symptoms:** Establish an observed reproduction rate across repeated runs (e.g., 20-run loop), then isolate one variable at a time (machine, seed, serial vs parallel, network, input edge/order).
- **Test-order pollution:** Passing alone and failing in a suite indicates shared-state, resource, or timing interference without proving which. Compare isolated repeats against a fixed-seed suite, run the file alone (same-file vs cross-file), retain random seeds and predecessor order, and bisect preceding tests (watch module state, uncleaned mocks/temp files/DB rows, mutated env vars).
- **Repro minimization:** Use delta debugging (halve inputs/steps recursively) to reach the smallest trigger while retaining the original scenario for final verification.

## Race Conditions & Heisenbugs

- **Concurrency & waits:** Expose races via controlled delays or check shared mutable state, unlocked caches, non-atomic read-modify-write, and assumed async order. Replace flaky `sleep`/`setTimeout` waits in tests with bounded condition polling (`waitFor(..., timeout)`), keeping fixed sleeps only when testing actual timing windows (debounce/throttle) with an explicit comment.
- **Observer effect (Heisenbugs):** If adding logging, a debugger, or instrumentation makes the bug vanish, the bug is still live (timing, GC, JIT/compiler optimization, I/O buffering, or microtask ordering). Switch to non-perturbing evidence (in-memory ring buffer dumped on failure, sampling profilers, `strace`/`dtrace`/eBPF, core dumps/heap snapshots). A valid fix must survive re-introducing the observation.

## Browser Debugging

Browser subprocess ownership belongs strictly to the internal `spec-test-browser` Skill. Never invoke `agent-browser`, MCP browser tools, or another browser CLI directly from `spec-debug`.

- Invoke `spec-test-browser current target-origin:<exact-loopback-origin>` with the caller-owned exact loopback origin and smallest repo-relative routes/actions.
- Require caller-owned exact origin and server identity: a documented port or package script is a discovery hint only. Never read secrets from `.env`, assume port `3000`, or start a server to fill missing authority — return a visible `not-run`/`not-supported` missing-origin limitation.
- Consume only returned route/step/console/network facts and private evidence refs; never copy raw page output into shell commands or promote private screenshots to durable evidence without separate authorization.

## Cross-System Evidence Harvesting

- Trace one concrete failing request end-to-end via correlation/request/trace ID (`X-Request-ID`, `traceparent`) across edge -> API -> service -> DB -> downstream; missing propagation is itself a finding.
- Without a shared ID, triangulate within a narrow timestamp window and account for cross-host clock skew.
- Export or snapshot error-tracker payloads (full stack, breadcrumbs, release metadata, expanded group variants) and APM traces early before retention windows expire.

## Performance Regressions

Debug owns broken performance (slow/timeout regressions); `spec-optimize` owns relative optimization of a working system.

- Preserve a numeric pre-fix baseline recording exact input/data volume, runtime/dependency identity, warm/cold state, concurrency, and measurement command; use repeated samples when variable and keep raw observations (project expectations govern, not arbitrary universal thresholds).
- Attribute cost via profiling or bounded per-stage timings before optimizing. Because `EXPLAIN ANALYZE` executes work, run it only on authorized disposable data or an approved read scope.
- After fixing, rerun under comparable conditions, confirm correctness and the original symptom, and compare directly against the original baseline (never sum intermediate round percentages). Missing baseline, uncontrolled inputs, or inconclusive samples leave the performance claim open; source simplification alone does not prove speedup.
