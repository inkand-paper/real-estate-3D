# PropView3D — Real Estate 3D Unit-Selection & Booking Platform

Version 1 is a 3D unit-selection and escrow-protected booking platform for apartment projects, starting in Dhaka, Bangladesh.

> **Core Rule:** The 3D model is an indicative visualization. The developer's signed floor plans and unit schedule are the source of truth for area, price, and availability.

## Architecture

- **Web App & API (`apps/web`)**: Next.js 15 (App Router) + TypeScript + Tailwind CSS + Three.js / React Three Fiber.
  - **Buyer Surface**: Discover (list + Dhaka map view), interactive 3D tower viewer with floor isolation, clickable status-coded units, 2D schedule fallback, unit comparison (up to 3), time-limited hold checkout, and post-booking legal timeline.
  - **Developer Dashboard**: Tenant-isolated unit inventory, inline price editing with change history, CSV bulk schedule import, and Stage B parametric 3D validation.
  - **Admin Console**: Developer verification queue, two-person payout approval workflow, double-entry ledger reconciliation, and immutable audit trail.
- **Database & Ledger (`packages/db`)**: Prisma ORM (SQLite for zero-config local dev; PostgreSQL + Row-Level Security policies in `packages/db/prisma/postgres/rls_policies.sql` for production), optimistic version locks against double-booking, and double-entry ledger.
- **Shared Package (`packages/shared`)**: Bilingual (`en` / `bn`) i18n dictionary, BDT currency/date formatting, and unit status metadata.
- **Sandboxed 3D Worker (`services/worker`)**: Python Stage A GLB validator and Stage B parametric tower `.glb` generator with schedule-area validation.

## Quick Start (Local Dev)

```bash
cp .env.example .env
cp .env.example packages/db/.env
cp .env.example apps/web/.env
npm install
npm run db:setup
npm run dev
```

Open `http://localhost:3000`. Use `/login` for quick-fill demo accounts (Buyer, Developer with TOTP MFA, Admin 1, Admin 2).

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Milestone Roadmap (M0–M10)

- [x] **M0–M5 Core**: Foundations, threat model, data model, auth + TOTP MFA, RLS policies, Stage A/B 3D viewer, buyer discovery/compare/booking hold, double-entry ledger, developer & admin consoles.
- [ ] **M6**: Stage B parametric tower wizard UI & Security Gate 2.
- [ ] **M7**: Stage C plan-assisted DXF / vector PDF converter & browser geometry correction editor.
- [ ] **M8**: Legal partner hand-off portal, disputes, and email/SMS/in-app notifications.
- [ ] **M9–M10**: Load/failure tests, backup restore drill, external pentest, pilot launch.
