# Decision Ledger

Use the run-local decision ledger for multi-phase work, unattended loops, a route change, a revert, a blocker, or a checkpoint that a future reviewer must understand. It lives beside the immutable run artifact at .spec-first/workflows/spec-work/<workspace-slug>/<run-id>/decisions.jsonl.

Read the current ledger before appending. Append with the internal producer and the sequence returned by read:

~~~sh
spec-first internal spec-work-decision-log read \
  --target-repo <repo> --workspace-slug <slug> --run-id <run-id>
spec-first internal spec-work-decision-log append \
  --target-repo <repo> --workspace-slug <slug> --run-id <run-id> \
  --input <decision.json> --expected-sequence <sequence> \
  [--expected-sha256 <last-record-sha256>]
~~~

The input JSON contains run_id, phase, decision, why, evidence and result. Evidence is a short pointer to a source file, test, command result, artifact or commit. Do not put raw logs, credentials, transcript text or absolute machine paths in a record.

The producer assigns a contiguous sequence, links each row to the preceding SHA-256, and refuses a stale sequence, a malformed chain, a symlinked run path or a concurrent writer lock. A valid ledger whose final line lacks a trailing newline is still readable; the next append inserts the line separator before its record instead of concatenating rows. The ledger is review evidence. run.json, append-only state snapshots and verification receipts remain the authority for execution state and completion claims.

Log decisions and checkpoints, not every command. If a record is wrong, append a superseding record. Never edit or truncate the ledger.
