# Spiral CLI Reference

Spiral (`@every-env/spiral-cli`) is an optional voice-matching enhancement wrapped by `node "<loaded-skill-dir>/scripts/check-spiral-auth.cjs"` (`<loaded-skill-dir>` = loaded `spec-promote` skill dir). Any missing binary, error, timeout, or non-JSON output falls through cleanly to Path B without blocking or exposing raw stdout/stderr/secrets.

## Path 0 — Optional Setup & Local Opt-Out

Deliver Path B drafts first. Before offering setup, resolve target root via separate `git -C <target> rev-parse --show-toplevel` and inspect `<root>/.spec-first/config.local.yaml`: skip Path 0 ONLY if an **uncommented** top-level `spec_promote_spiral_optout: true` exists (ignore commented `# spec_promote_spiral_optout: true` template lines!).

- **Ask once via host blocking question tool (chat fallback if absent/errors):** Disclose durable opt-out in stem and offer 2 self-contained options: `Sign in to Spiral` / `Install Spiral` vs `Draft directly without Spiral`.
- **Sign in (`spiral login --json`):** Surface `auth_url` + `user_code` (never ask user to paste API keys in chat!), re-check with `scripts/check-spiral-auth.cjs` on confirmation (for legacy CLI `< 1.8.0`, instruct `npm i -g @every-env/spiral-cli@latest` or manual `spiral login`).
- **Install:** Direct user to Settings -> Connect an Agent for single-use `npx @every-env/spiral-cli@latest setup --pairing-code <code>`.
- **Opt-out write (explicit decline only, never on failed auth/install):** Verify `<root>/.spec-first/config.local.yaml` is untracked with safe non-symlink ancestors, write/uncomment `spec_promote_spiral_optout: true`, ensure `.spec-first/*.local.yaml` is gitignored (append to `git rev-parse --git-path info/exclude` if needed so `.gitignore` stays untouched), read back to verify, and confirm in one short line.

## Path A — Calling `spiral write` (`--instant --json`)

Requires explicit `provider_egress_authorization: authorized` (`provider_egress_authorization_missing` otherwise -> Path B).
- **Single-channel N variations:** Avoid cue words (`campaign`, `across`, `multi-channel`, `everywhere`, `cross-post`) and pass `--num-drafts <1-5>`; cue words or >=2 channels collapse `--num-drafts` into campaign mode.
- **Multi-channel set:** Name desired channels in prompt; `--num-drafts` is ignored and Spiral emits per-channel `drafts[]` arrays.
- Never display internal `text` field; answer rare `needs_input` from existing context via `--session` or fall back safely to Path B emitting only an allowlisted receipt.
