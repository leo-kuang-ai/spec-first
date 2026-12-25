# Task Visibility

Before Step 1, if host task tracking is available, publish a brief view of remaining pipeline outcomes; clear/replace LFG's view before invoking a child skill so only the child's task surface shows, then refresh on return. Add conditional stages only when their gate fires (record explicit reasons for skipped stages). Never simulate a task list in chat if unavailable.

Narrate observed outcomes (one line when a step lands—never intentions, never treating an earlier receipt as a later step's completion). A turn ends ONLY at `DONE` or an explicit `GATE` stop stating blocking condition, owner, and recovery path (never silently stall).
