---
name: autoresearch:reason
description: "Adversarial debate with blind judges until convergence"
argument-hint: "[Task: <question>] [Domain: <type>] [--mode convergent|creative|debate] [--judges N] [Iterations: N] [--evals]"
---

# Autoresearch Reason Protocol

**Args (`$ARGUMENTS`):** `Task:`, `Domain:`/`--domain` (`software|product|business|security|research|content`), `--mode convergent|creative|debate`, `--judges N` (`3|5|7`, def `3`), `--convergence N` (def `3`), `Iterations:` (def `8`), `--judge-personas`, `--no-synthesis`, `--temperature`, `--evals`, `--chain`.

If `Task` or `Domain` missing, batch-ask via `request_user_input`. Load `references/reason-judge-protocol.md`, create `autoresearch/reason-{YYMMDD}-{HHMM}/` (`reason-results.tsv`, `lineage.md`, `summary.md`), and set `incumbent = null`, `convergence_count = 0`.

## Refinement Loop & Safeguards

1. **Author-A:** Cold-start candidate `A` (or `incumbent` on round `> 1`).
2. **Critic:** Cold-start adversarial review; report ONLY evidence-backed flaws (none is valid — never invent flaws or compliment) plus improvement direction.
3. **Author-B:** Cold-start candidate `B` addressing critique while preserving `A`'s strengths.
4. **Synthesize (unless `debate` / `--no-synthesis`):** Produce hybrid `AB` from task + `A` + `B`.
5. **Blind Judge Panel:** Pass ONLY produced candidates (`A`/`B`, plus `AB` iff synthesis ran) with randomized labels (identity map stored in `lineage.md`). Resolve majority ranking via identity map — preserve tied incumbent on tie, otherwise report tie with zero convergence increment; never select absent `AB`; source evidence still overrides panel consensus.
6. **Convergence & Oscillation:** Increment `convergence_count` when winner == incumbent (stop at `N` in `convergent`/`debate`, never auto-stop in `creative`); recommend stop if incumbent flips 5+ times in 8 rounds (`evals-summary.md` on `--evals`). Emit `handoff.json` (`source: "reason"`) before `--chain`.
