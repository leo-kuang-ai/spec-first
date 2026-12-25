# Pipeline Mode (Legacy `mode:pipeline`)

For legacy `mode:pipeline` callers (`spec-lfg` uses `mode:pipeline-return`). Keeps normal Full/Targeted evaluation and validation with three unattended rules:

1. **Never call the blocking-question tool.** Return structured `needs-human` residuals to the outer workflow.
2. **Preserve complete decisions:** return the exact typed residual from `references/evaluation-rubric.md` (`type`, `sources`, `decision_context`, `thread_urls`), continue unrelated authorized work, and never return complete while unresolved decisions remain. Only with explicit `reply_authorization`, post a condensed `decision_context` (concern, investigation, reason, options/tradeoffs, recommendation) on each owned open thread—never a bare acknowledgment. Leave covered threads open and never edit the PR body (including ticking `## Residual Review Findings`) without separate caller authorization (return closed bullets for the caller to tick).
3. **Stop demonstrated non-convergence at the root:** when caller-supplied `trajectory` (`unresolved_trend`, `new_threads_this_tick`) shows rising unresolved threads or fresh threads across passes, check for a shared root/treadmill, raise one approach-level `needs-human` decision preserving all owned source IDs and thread URLs, and stop fixing repeated instances (continue independent authorized fixes).
