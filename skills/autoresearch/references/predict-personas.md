# Predict Personas

## Default (5) & Adversarial (`--adversarial`, 5)

- **Default:** `Software Architect` (boundaries/coupling/10x scale), `Security Analyst` (exploits/authz/sanitization), `Performance Engineer` (complexity/I-O/caching), `Reliability Engineer` (failure modes/retries/observability), `Devil's Advocate` (hidden assumptions/over-engineering).
- **Adversarial:** `The Breaker` (crash/corrupt), `The Cheater` (rule bypass), `The Scaler` (1000x load), `The Newbie` (API misuse), `The Malicious Insider` (exfiltration).

## Protocol & Schemas

1. Analyze independently (isolated when authorized & capable; otherwise serial with disclosed `persona_isolation: degraded-shared-context`).
2. Record `severity`, `confidence (0-100%)`, `file:line`, and `recommendation` (`### [Persona Name] — [N findings]`).
3. Cross-examine challenges, deduplicate conflicts (`### Consensus — [N findings after dedup]`), and enforce an **anti-herd counter-argument** if consensus is unanimous.
