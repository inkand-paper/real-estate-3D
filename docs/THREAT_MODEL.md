# Threat Model — PropView3D (M0 Foundation)

## Scope & Core Rule
The platform handles developer identity/company verification documents, architectural plans/3D models, and buyer booking tokens. Security is enforced from M0 with mandatory security gates at M2, M6, and M9.

**Core rule:** The 3D model is a visualization only. The developer's signed floor plans and unit schedule are the source of truth for area, price, and availability.

## Threat Matrix & Controls

| Threat | Example | Primary Control | Verification |
| :--- | :--- | :--- | :--- |
| **Fake developer or listing** | A scammer lists an unowned project and collects tokens | Company + trade licence + ownership verification, manual admin approval, verification level badges, staged payouts | Unverified developer cannot publish listings (`M2` gate) |
| **Double booking** | Two buyers pay for the same unit simultaneously | Atomic DB transaction with row lock / optimistic version check + time-limited hold (`HOLD_TTL_MINUTES = 15`) | 100 concurrent booking attempts produce exactly 1 hold/booking (`M5` test) |
| **Malicious upload** | Crafted DWG, DXF, or IFC file exploits parser | Sandboxed containers (`internal` network, no secrets, `read_only`, CPU/RAM/time limits), content-type sniffing, size limits | Malicious file tests fail safely without escaping sandbox (`M3` gate) |
| **Account takeover** | Stolen developer login changes unit prices or payout bank | Mandatory TOTP MFA for `DEVELOPER` and `ADMIN`, short-lived HttpOnly cookies, login rate limiting, alerts on price/bank edits | MFA enforcement & price-change audit tests (`M1` gate) |
| **Payment tampering** | Client edits token amount or replays gateway callback | Server-side amount lookup only, HMAC-SHA256 signed webhooks, idempotency keys, daily double-entry ledger reconciliation | Replayed webhooks change nothing; ledger balances (`M5` test) |
| **Data leak (cross-tenant)** | One developer reads another developer's drafts or plans | Tenant isolation enforced on every server query + PostgreSQL Row-Level Security (RLS) + private storage with short-lived signed URLs | Cross-tenant read attempts fail in automated tests (`M1` gate) |
| **Injection & XSS** | `<script>` in project description or unit notes | Zod schema validation on every API route, parameterised ORM queries (Prisma), strict Content-Security-Policy, React escaping | Automated input validation & CSP checks |
| **Insider misuse** | Admin edits a booking or triggers unauthorized payout | RBAC on every endpoint, immutable append-only `AuditLog`, two-person approval rule for all payouts | Payouts require 2 distinct admin approvers (`M8` gate) |

## Security Gates
- **Gate 1 (M2):** Auth, MFA, RLS/tenant isolation, upload validation, unverified developer publish block.
- **Gate 2 (M6):** Parametric area validation accuracy, worker sandbox isolation, booking concurrency & ledger balance.
- **Gate 3 (M9):** Load & failure tests, backup restore drill, external penetration test sign-off.
