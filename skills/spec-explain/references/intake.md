# Input Classification & Operational-Question Gate

Classify into concept, diff, idea, or work-recap window by reasoning over the prompt before grounding.

- **Forcing tokens (standalone nonempty prefixes only — explicit token beats inference):**
  - `diff:<ref-or-range>` -> diff mode (`diff:` + `since:` together conflict -> clarify cleanly)
  - `since:<window-or-ref>` -> recap mode (default `7d` ONLY if no window stated; preserve natural-language window via active timezone)
  - `output:<md|html>` -> format override (`html` default; unknown `output:` logs `Ignored unknown output: value '<value>' — using html` and keeps `html`)
  - Unrecognized `<word>:<word>` (e.g., `feat:`) remains literal topic text.
- **Inference & tiebreak:** Resolvable repo change -> **diff** (wins ties over topic); work-over-time -> **recap**; user proposal -> **idea** (fixed given); else **concept** (ground in repo ONLY when it touches the repo).
- **Audience:** Default to the user; explicit third-party audience drops second person and adapts orientation without cutting depth or converting into slides/status updates.
- **Operational-question gate:** Ordinary questions about current behavior, config, status, or diagnosis answer directly in chat with ZERO scratch dir or artifact unless explicit teaching intent or `diff:`/`since:` applies.
