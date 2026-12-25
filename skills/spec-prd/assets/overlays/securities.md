---
doc_role: securities-domain-reference
artifact_kind: prd-template-appendix
status: active
created: 2026-05-30
author: leokuang
note: Optional built-in overlay for securities/brokerage incremental PRDs, loaded only via Template Trigger Map on explicit securities/trading signals. All rules, cycles, and jurisdictions below are industry examples only — never confirmed facts until verified by project source or the current conversation user.
---

# Securities Industry Reference Overlay

Load only on explicit securities/trading signals from input, project source, or current user. Evaluate C1–C20 item by item; expand applicable items in `00-generic.md` or surface conditional sections and mark inapplicable items "not involved". Tag every rule with its evidence source (`confirmed-source` / compliance confirmation / `external-research` / `assumption`); route uncertain rules to `Outstanding Questions`. Direct all human questions strictly to the current user (compliance/legal docs and co-signatures are evidence, never a second human contact).

## 1. Mandatory Cross-Cutting Checks (C1–C20)

| # | Focus | Questions to resolve | Typical surfaces |
| --- | --- | --- | --- |
| C1 | Regulation & Compliance | Jurisdiction, entity, license, compliance review, risk disclosure, disclaimer, marketing/investor-ed review? | All |
| C2 | Investor Suitability | Client classification, risk tolerance vs product risk matching, access gating, expiry, disclosure confirmation? | App, Admin, Backend |
| C3 | AML & KYC | Identity verification, CRA, EDD, sanctions/blacklist screening, expired docs, beneficial ownership? | Admin, Backend |
| C4 | Risk Control | Position/concentration limits, margin/buying power, exposure, stop-loss, buy restrictions, cooling-off, abnormal trading triggers & actions? | Backend, App, Admin |
| C5 | Market Data | L1/L2, real-time vs delayed permissions, vendor/source, trading hours, halts, circuit breakers, no-permission display? | App, Backend |
| C6 | Trades & Orders | Markets/instruments, order types, TIF, sessions, cancel/modify, conditional orders, cross-market differences? | App, Backend |
| C7 | Funds & Settlement | Multi-currency, deposit/withdrawal, buying power, freeze/unfreeze, fees, settlement cycle (`T+N`), billing, reconciliation? | Backend, Admin, App |
| C8 | Multi-Jurisdiction / License | Rule isolation and overrides across entities/licenses (e.g., VBrokers, Tickrs, M+Global)? | All |
| C9 | Audit & Traceability | Audit logs, retention period, risk/suitability confirmation, dual recording, e-contract notarization? | Admin, Backend, App |
| C10 | Precision & Time Zones | Price precision, tick size, price limits, currency format, exchange vs local user timezone display/conversion? | App, Backend |
| C11 | Content & Advisory Boundary | News, investor ed, marketing, strategies, stock picks, disclaimers, suitability warnings, publish review? | App, Admin |
| C12 | Complaints & Exceptions | Failed trade recovery, fund/order anomaly owner, compensation, manual review, CS scripts/SOP? | Admin, Backend, App |
| C13 | Corporate Actions | Cash/stock dividends, splits/consolidations, rights, M&A, delisting, ticker/ADR ratio changes -> qty, cost basis, cash, tradability, user election, notices? | Backend, App, Admin |
| C14 | Fees, Taxes & Disclosures | Commission, platform/exchange/regulatory/settlement fees, FX spread, margin interest, withholding/stamp/capital-gains/W-8BEN tax, pre-trade estimate & post-trade vouchers? | App, Backend, H5/PC |
| C15 | Notifications & Timeliness | Channels (in-app/push/SMS/email/call), SLA, retries, fallback, audit for margin calls, fills, forced liquidation, corp actions, anomalies? | Backend, App, Admin |
| C16 | Availability & Continuity | Trading-hour availability, circuit-breaking/degradation, incident notices, DR/no-loss/no-dup, regulatory incident reporting? | Backend, Mixed |
| C17 | Cross-Border Data & Privacy | Storage residency, cross-border transfer consent/assessment, subject rights (query/correct/delete/withdraw), PIPL/HK PDPO/GDPR/SG PDPA? | All |
| C18 | STR & Regulatory Reporting | Suspicious/large-value transaction triggers, position/trade filings, review officer, deadlines, anti-tipping-off confidentiality, retention? | Backend, Admin |
| C19 | Paper / Simulated Trading | Strict isolation from real funds/orders/stats, simulated vs real quotes, clear anti-misleading labels, compliant conversion to live? | App, Backend |
| C20 | Account Security & Anti-Fraud | Login/lockout/anomaly detection, session timeout/kick, device binding, 2FA/OTP/biometric on sensitive ops, ATO freeze/appeal/restore (distinct from C3 KYC & C4 trade risk)? | App, Backend, Admin |

## 2. Securities PRD Metadata & Example Values (Confirm Per Period — Never Assume)

- **Metadata:** Jurisdiction/entity/license, target market (`HK/US/A-share/Funds/Options/Bonds`), instrument, customer tier (`Retail/PI/Institution/Unopened/Internal`), account type (`Cash/Margin/Integrated/Demo/N/A`), funds/trading affected?, PII/sensitive?, compliance/risk sign-off needed?, rule evidence source.
- **Order types & TIF (examples):** Market (price protection/hours), Limit (tick/overprice), Stop, Stop-Limit, Conditional; Day / GTC / IOC / FOK (defaults, expiry status, prompts).
- **Sessions (examples):** HK (pre-open, AM, PM, closing auction, optional dark pool); US (pre/regular/after-hours order restrictions, TZ); A-share (call auction, AM, PM, price limits, lot size, calendar).
- **Lifecycle states (examples):** Account (`Pending/Review/Active/Restricted/Frozen/Dormant/Closed`); Funds (`Unsettled/Settled/Pending-Review/Frozen/Unfrozen/Withdrawing/Failed/Returned`).
- **Settlement (`T+N`):** Never hard-code — confirm official period cycle with compliance/ops per market.

## 3. Domain Checklists (What The PRD Must Specify)

- **Account Opening / KYC:** Field business meaning/masking, doc expiry reminders/restrictions/recovery, CRA/EDD triggers/manual review, sanctions/blacklist hit UX & freeze, profile-change re-approval impact.
- **Suitability:** Client tier gating (hidden/disabled/confirm), risk-level matching, expired assessment, disclosure timing/trace, fail outcome (block/warn/manual).
- **Market Data / Content:** Real-time/delayed/no-permission display, vendor source, refresh cadence, halt/circuit-breaker UX, review/disclaimers on ed/advisory/marketing.
- **Trading / Orders / Positions:** Pre-trade gates (login/account/permission/suitability/risk), price/qty precision & limits, state transitions (`Submitting/Working/Partial/Filled/Cancelled/Failed`), timeout/dup/conflict/partial handling, cancel/modify rules.
- **Funds / Settlement / Reconciliation:** Available/withdrawable/buying-power/frozen/fee impacts, currency/FX conversion basis, deposit/withdrawal review/failure/return, `T+N` availability, reconciliation mismatch & manual compensation UX.
- **Corporate Actions (C13):** Action types, position/cost/odd-lot impact, cash/tax/FX impact, halt/record/pay dates, user election deadline & default, notices (C15), adjusted price/cost display.
- **Fees & Taxes (C14):** Fee types, calc basis/caps/floors/rounding, pre-trade estimate (itemized vs total), withholding/W-8BEN rules, post-trade vouchers/exports, entity fee differences.
- **Operations & Compliance (C15–C20):** Delivery channels/SLA/retry/audit (C15); trading-hour SLA/degradation/DR/announcements (C16); applicable privacy law/residency/cross-border consent/DSR (C17); STR triggers/deadlines/anti-tipping-off (C18); paper-trading isolation/labels/stats exclusion (C19); login/session/device/2FA triggers/failure-timeout/bypass/ATO freeze-appeal-restore (C20 — never write bare "add CAPTCHA").

## 4. Data Retention Matrix & Jurisdiction Differences

| Record (`KYC` / `Suitability` / `Orders-Trades` / `Funds` / `Dual-Recording-EContract` / `Audit Log` / `AML-STR` / `Notices`) | Sensitivity | Retention (compliance-confirmed) | Queryable roles | Exportable? | Expiry action | Evidence tag |
| --- | --- | --- | --- | --- | --- | --- |

Consolidate regional variations in one table rather than scattering prose:
`Difference (Currency / TZ / Markets / Suitability / Compliance / Tax-W8BEN / Fees / Data-Residency / Retention-Export) | Default | Jurisdiction A | Jurisdiction B | Affected module`.

## 5. Glossary & Regulatory Leads (Research Leads Only, Not Confirmed Requirements)

- **Glossary:** `KYC` (Customer Due Diligence), `CRA` (Customer Risk Assessment), `EDD` (Enhanced Due Diligence), `Suitability` (risk matching), `Buying power`, `Margin / Maintenance Margin`, `Forced liquidation`, `Market data tier` (L1/L2, real-time/delayed), `Halt / Circuit breaker`, `Operating entity / license`, `Dual recording` (audio/video), `Four-eye / Maker-Checker`, `Corporate Action`, `Margin call`, `Ex-dividend / Ex-rights`, `Withholding tax`, `STR` (Suspicious Transaction Report), `Tipping-off` (prohibited disclosure to investigated client), `BCP/DR`, `ATO` (Account Takeover), `OTP`, `2FA/MFA`, `Trusted Device`.
- **Regulatory leads (annotate date, jurisdiction, entity, and evidence tag when cited; follow latest compliance text):** CSRC Order No. 130 (Suitability); CSRC Order No. 218 (Network & Info Security / CII); PBOC/CBIRC/CSRC Order No. 11 (2025, CDD & Record Retention); Securities/Futures Data Security Guidelines.

## 6. Product Behavior vs Implementation Boundary

Write product/compliance constraints (pre-trade suitability intercept; period settlement cycle; delayed-quote labeling; margin-call alert trigger; withdrawal compliance review; authorized masked audited export) — leave service APIs, rule/liquidation engines, clearing journals, quote gateway protocols, workflow tables, and export job storage to `spec-plan`.
