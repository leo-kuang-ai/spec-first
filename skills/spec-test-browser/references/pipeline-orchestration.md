# Pipeline-Mode Browser Orchestration

Read when invoked with `mode:pipeline` (`spec-lfg` or automated callers). Unattended mode grants zero project-mutation, server-control, or browser-effect authority.

- **Exact origin & server:** Require one explicit loopback `target-origin:<origin>` (`not_run` / `target-origin-missing` or `target-origin-invalid` otherwise). Never read runtime profiles, inspect package scripts, scan ports, or signal/stop the caller server.
- **Probe & conformance:** Require `execution_readiness: ready`, `conformance_status: passed`, and `capabilities.exact_origin_confirmed: true` from `node "$SKILL_DIR/scripts/agent-browser-run-context.cjs" probe`; any conformance/identity/cleanup failure returns `not_supported` with zero navigation subprocesses (`conformance_recovery` guides isolated session close cleanup without touching the server).
- **Execution & gates:** Never prompt for TTY/human flows (mark OAuth/email/payment/SMS `Skip` with reason); stop missing mutation/external effect flows before plan write (`not_run` / `browser-mutation-authorization-required`); first `open` must precede `vitals`/snapshots/screenshots and stops subsequent steps on failure; report every route (`Pass`/`Fail`/`Skip`), cleanup status, `action_process_calls`, and private evidence refs per `references/route-and-report.md` (passed routes cannot mask cleanup/wrapper failures).
