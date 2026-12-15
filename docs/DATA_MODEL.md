# Data Model & Double-Entry Ledger Architecture

## Core Hierarchy
`Developer` (tenant) → `Project` → `Building` → `Floor` → `Unit`

- **Developer**: Holds `verificationStatus` (`PENDING`, `VERIFIED`, `REJECTED`), `verificationLevel` (`NONE`, `BASIC`, `FULL`), company registration, trade licence, and payout details.
- **Project**: Belongs to a `Developer`. Contains location (`city`, `area`, `lat`, `lng`), `handoverDate`, `status`, amenities, and `isPublished`.
- **Building**: Belongs to a `Project`. References `activeModelUrl`, `modelVersion`, and `validationStatus`.
- **Floor**: Belongs to a `Building`. Stores `floorNumber`, `label`, `elevationMeters`, `floorHeightMeters`.
- **Unit**: Belongs to a `Floor` and `Building`. Has a stable `unitCode` (e.g., `T1-F03-U01`) matching the 3D mesh name, `carpetAreaSqft`, `builtUpAreaSqft`, `balconyAreaSqft`, `bedrooms`, `bathrooms`, `facing`, `priceBdt`, `bookingTokenBdt`, and `status` (`AVAILABLE`, `HELD`, `BOOKED`, `SOLD`).

## Booking & Concurrency
- **Booking**: Links `Unit`, `Buyer` (`User`), `status` (`HELD`, `CONFIRMED`, `EXPIRED`, `CANCELLED`, `REFUNDED`), `holdExpiresAt`, `tokenAmountBdt`, `platformFeeBdt`, `idempotencyKey`, and `gatewayRef`.
- Atomic hold acquisition uses a database transaction that checks `unit.status === 'AVAILABLE'` (or expired hold) and increments `unit.version` atomically.

## Double-Entry Ledger
Every taka movement creates balanced `LedgerEntry` rows (`debitAccount`, `creditAccount`, `amountBdt`, `bookingId`, `reference`).
- **On confirmed token payment:** Debit `GATEWAY_CLEARING`, Credit `ESCROW_LIABILITY`.
- **On escrow release to developer:** Debit `ESCROW_LIABILITY`, Credit `DEVELOPER_PAYABLE` (net) + Credit `PLATFORM_FEE_REVENUE` (fee).
- **On refund:** Debit `ESCROW_LIABILITY`, Credit `GATEWAY_REFUND_CLEARING`.

## Immutable Audit Log
`AuditLog` records `actorId`, `actorRole`, `action`, `entityType`, `entityId`, `tenantId`, `beforeJson`, `afterJson`, `createdAt` for every login, price change, verification decision, booking, and payout approval.
