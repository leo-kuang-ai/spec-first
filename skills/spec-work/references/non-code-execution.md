# Non-Code Execution (Knowledge-Work Carve-Out)

Loaded from Phase 0 only when metadata declares `execution: knowledge-work` (synthesized document, study artifact, research write-up). Skip all code-shipping machinery (branch/worktree, U-ID/task-pack dispatch, Test Discovery, incremental commits, `references/shipping-workflow.md`).

1. **Read the plan completely** — honor its source list, synthesis structure, and confirmed forks.
2. **Read user-named sources directly** (PDFs, transcripts, docs, links) as authoritative; report missing sources plainly rather than inventing from memory.
3. **Produce the deliverable** matching the plan's shape and confirmed decisions.
4. **Save & report** to a durable repo-tracked path (default under `docs/` or user-named path), report its absolute path, and offer (never force) git commit.

If producing the deliverable legitimately requires emitting code, config, or a data-transform script, route that bounded sub-step through normal code execution so Test Discovery, review, and commit hygiene apply — never emit code silently under this carve-out.
