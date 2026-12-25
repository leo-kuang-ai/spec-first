# `why_it_matters` — Writing Guide

Lazy reference for `references/subagent-template.md`. Required non-empty field (~2–4 concise sentences) consumed across walk-through, bulk preview, Open Questions, and headless output:
1. **Lead with observable consequence** for the reader/implementer (what breaks, gets misread, or causes a wrong decision) — NEVER open with bare section citations (`Section X says...`).
2. **Explain how `suggested_fix` addresses root cause**, citing matching repo/document patterns when available.

**Weak:** `Section "Classification Tiers" lists four tiers but Section "Synthesis" routes three. Reconcile.`
**Strong:** `Implementers will disagree on which tier a finding lands in because Classification Tiers enumerates four values while Synthesis routes only three without naming an authority. The owning requirement mandates all four tiers; add the missing Synthesis route so execution satisfies it.`
