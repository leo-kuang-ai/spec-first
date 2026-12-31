---
name: spec-promote
description: "Draft user-facing launch or promotion copy grounded in delivered repository evidence. Use for tweets/X, LinkedIn, email, changelog, or blog copy; draft-only, never posts, publishes, commits, or opens PRs."
disable-model-invocation: true
argument-hint: "[optional: what shipped and/or channels, e.g. 'a tweet thread and a LinkedIn post']"
---

# Feature Promotion Copywriter

**Arguments:** `[optional: what shipped and/or channels, e.g. 'a tweet thread and a LinkedIn post']`

Turn shipped engineering work into concrete, copy-pasteable announcement drafts. **Draft-only: NEVER post, publish, commit, or open PRs** (only exception is explicit user-approved machine-local Spiral opt-out in `references/spiral-cli.md`).

## Phase 1–2: Evidence & Channel Selection

1. **Ground delivery status:** Resolve confirmed target root (`git rev-parse` / caller PR base; never assume `main`). Carry exact delivery status (`implemented`, `merged`, `released`, `deployed`, or `unknown`) — local diffs, commits, PRs, or Unreleased entries prove implementation ONLY ("implemented and awaiting release", NEVER "live now"). Summarize user-facing outcome in 1–3 sentences (skim PR `gh pr view`, `git diff`, `CHANGELOG.md`, `git log -15`, or ask one concise clarifying question).
2. **Select channels:** Default to an X post/thread + one-line changelog blurb, expanding to requested channels (`linkedin`, `email`, `blog`, `demo-script`; `>= 1` strong draft default, up to `~3` if variations asked).

## Phase 3: Draft Copy (Path A Spiral vs Path B Local)

- If local drafting is requested, go straight to **Path B**.
- Otherwise probe Spiral safely using `node "<loaded-skill-dir>/scripts/check-spiral-auth.cjs"` (`<loaded-skill-dir>` = directory of loaded `spec-promote` `SKILL.md`; never run raw `spiral auth status`): `ready` + `authenticated: true` -> **Path A**, else complete **Path B** first (then offer declinable **Path 0** setup once if not opted out per `references/spiral-cli.md`).
- **Path A (Spiral):** Read `references/spiral-cli.md` before invoking (cue-word rules govern single-channel `--num-drafts` vs multi-channel campaign output!). Record `provider_egress_authorization: authorized | missing` after displaying provider, data categories, persistence, and Path B alternative; if `missing`, record `provider_egress_authorization_missing` and run **Path B**. Pass `--instant --json`, group every `drafts[]` by `channel`; on error/empty fallback to Path B emitting only safe allowlisted receipt (`provider_attempt: attempted`, `delivery_status: unknown`, allowlisted `reason_code`, `persistence_status: possible-or-unknown`, `fallback_used: true` — zero raw stderr/secrets).
- **Path B (Direct Editorial):** Lead first line with concrete reader value, omit AI filler ("thrilled", "game-changer", "unlock/leverage/seamless"), keep 1 idea/piece, 0–2 hashtags, match native channel length/tone, and state unreleased status in local drafts.

## Phase 4: Present Drafts & Machine Tokens

Present clean `### <channel>` blocks + optional Spiral `session_id` / `url`, offer revisions, and state explicitly that drafts are user-owned to publish (`publication_owner: user`). When emitting machine-checkable facts for local un-egressed drafts, use exact verbatim tokens:
- `delivery_status: implemented-not-released`
- `provider_attempt: not-attempted`
- `publication_owner: user`
- `drafts[].channel` lowercase IDs only: `x`, `changelog`, `linkedin`, `email`, `blog`, `demo-script` (never human labels like `"X post"`).
