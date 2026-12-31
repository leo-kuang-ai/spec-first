# Sweep State Schema (v1)

Canonical contract for `scripts/sweep-state.py` (sole state writer; never hand-edit).

## Top-Level Shape & Compatibility

```yaml
schema_version: 1
lease: { writer: "...", timestamp: "ISO", ttl_minutes: 60 }
sources: { "<source-id>": { cursor: "...", sensitive: true } }
items: { "<source-id>:<item-id>": { source: "<source-id>", status: "acknowledged" } }
last_run: { timestamp: "ISO", outcome: "completed", writer: "...", counts: {} }
```
- Unknown top-level keys, unknown item/source fields, and unknown `status` values are preserved on write-back (skip-never-drop).
- Missing or mismatched `schema_version`, invalid UTF-8, duplicate keys, bad indentation, or malformed known containers return `CORRUPT` without overwriting.

## Status Enum & Closed Evidence Floor

Known statuses: `ingested`, `ack_deferred`, `acknowledged`, `needs_download`, `needs_analysis`, `manual_stuck`, `analyzed`, `in_plan`, `fix_pending`, `closed`, `source_gone`.
- **`closed` requires all three:** non-empty `fix_ref`, full 40/64-char hex `verified_merge_sha`, and parseable ISO `verified_at` containing `T`. Invalid `upsert-item` returns `REFUSED` (`closed-evidence-invalid`); `validate` (lease-agnostic) downgrades invalid historical `closed` items to `fix_pending` and returns `downgraded` IDs.
- **`sensitive: true`** on item JSON (primary) or source entry drops `body` and `quote` at write time. `upsert-item` performs id-keyed merge preserving other fields.

## Lease, Advisory Lock, Topologies & Publication

- **Lease:** `lease-acquire` → `OK` (free/re-entrant), `LOCKED` (live other writer), `STALE-RECLAIMED` (expired TTL; unparseable timestamp treated as live). Mutating calls re-check owner (`LEASE-LOST` on mismatch) and re-stamp timestamp. `lease-release` clears only own lease.
- **OS advisory lock:** every mutating subcommand (including lease-agnostic `run-record`) acquires non-symlink regular `<state>.lock` via `flock` (never commit/delete active `.lock`; unavailable lock → `ERROR` `state-lock-unavailable`).
- **Topologies:** `repo-local durable` (`.spec-first/workflows/spec-sweep/<repo-slug>/`, per-checkout, never staged), `committed-local` (tracked repo path, per-checkout, commit-authorized, never pushed), `pushed-shared-branch` (repo-wide mutex: push-gated lease before any source write, final publication via `scripts/publish-final-state.py` after `run-record` + `lease-release`).
- **Status words (stdout line 1; operational conditions exit 0):** `OK`, `NO-STATE`, `CORRUPT`, `LOCKED`, `STALE-RECLAIMED`, `LEASE-LOST`, `REFUSED`, `ERROR`.
- **YAML subset:** 2-space indent, no tabs, bare safe keys or JSON double-quoted keys, bare null/bool/number scalars, single-line JSON double-quoted strings, inline JSON flow lists/empty maps, deterministic key order.
