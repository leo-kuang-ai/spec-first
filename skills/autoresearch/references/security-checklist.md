# Security Audit Checklist

## STRIDE & OWASP Top 10 (2021)

- **STRIDE:** `Spoofing` (weak auth/sessions), `Tampering` (unvalidated input/SQLi), `Repudiation` (missing audit logs), `Info Disclosure` (stack traces/secrets), `Denial of Service` (unbounded queries/rate limits/ReDoS), `Elevation of Privilege` (missing authz/IDOR).
- **OWASP:** `A01` Broken Access Control, `A02` Crypto Failures, `A03` Injection, `A04` Insecure Design, `A05` Security Misconfig, `A06` Vulnerable Components, `A07` Auth Failures, `A08` Data Integrity, `A09` Logging Failures, `A10` SSRF.

## Personas, Severity & Metric Limits

- **Personas:** `Security Adversary`, `Supply Chain Attacker`, `Insider Threat`, `Infrastructure Attacker`.
- **Severity (`Critical|High|Medium|Low|Info`):** Every finding needs exact `file:line` exploit evidence, reproduction steps, and concrete mitigation.
- **Composite metric:** `score = (owasp_tested / 10) * 50 + (stride_tested / 6) * 30 + min(unique_findings, 20)`. Measures audit coverage activity ONLY, not system safety; report severity counts separately.
