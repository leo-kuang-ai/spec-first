# Conditional Test Value Lens

Use inside the code-quality review ONLY when substantive tests are in scope or explicitly requested (report-only; never grants edit authority or weakens `proof-test:`/test seams).

- **Value criterion:** A test earns its keep if it catches a credible behavioral/contract regression while surviving equivalent refactors (inspect test, covered code, callers, and run it before judging; failing/unavailable tests are defects or limitations, never deletion candidates).
- **Anti-patterns to flag:** Assertions computed by the code under test, fixtures supplying expected production output, negative cases failing at the wrong guard, vacuous assertions, or brittle private call checks unrelated to a real contract.
- **Protection rules:** Keep unique API, security, schema, migration, release, or static path/byte contract checks (even if slow or implementation-adjacent). Name surviving stronger test + exact regression before advising merge/removal; keep `proof-test:` / test seams untouched unless returning concrete defects to the owner. Return location, issue, proposed action, protected-proof status, surviving coverage, and verification limits.
