# Grounding the POV

Create one owner-only scratch directory reused for all dossiers:
```bash
umask 077
SCRATCH_DIR="$(mktemp -d "${TMPDIR:-/tmp}/spec-first-pov.XXXXXX")"
[ -d "$SCRATCH_DIR" ] && [ ! -L "$SCRATCH_DIR" ] || { echo 'private scratch creation failed' >&2; exit 1; }
chmod 700 "$SCRATCH_DIR"
```

- **Dispatch & tiers:** Pre-launch arg rejections retry once; capacity limits queue then fall back boundedly inline; collect launched scouts before retry; never claim independent coverage inline. Tiers: `Extraction` (`references/agents/project-grounding-scout.md`, `references/agents/precedent-activity-scout.md`), `Generation` (`references/agents/external-evidence-researcher.md`), `Ceiling` (reasoning stays in main session). Inject full shape/question/frozen approaches/tier/`SCRATCH_DIR` into every brief.
- **Project orientation & tier depth:** Derive fresh repo orientation + dirty state before candidate research (never reuse across runs/worktrees). `Tier 1` combines project + local prior-decisions + bounded external check (skipping standalone precedent scout); `Tier 2` runs full lenses with corroboration preference; `Tier 3` requires wide search and **two independent external sources per load-bearing claim** (single source triggers `Hold` under external floor).
- **Two-level capability & provenance buckets:** File reads (`docs/solutions/`, ADRs) always run; tracker/PR/web degrade cleanly. Keep *observed-project-facts* and *verified-external-facts* strictly separate from unverified *conversation-claims* and *unconfirmed-assumptions*; provider outputs stay advisory until cited sources are re-read.
