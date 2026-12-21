# Astrovia Enterprise — Support & Account Recovery Portal

Web application for creating support tickets, managing recovery workflows, and tracking SLA & platform reports for **Google Account, Facebook, WhatsApp, Instagram, TikTok**, and extensible custom platforms.

## Features

- **Customer Portal (`/portal` & `/track`):**
  - Authenticated client access to submit, view, and track account recovery cases.
  - Public **Track Ticket** page (`/track`) verifying Ticket Number + Account Email to show safe milestone progress and SLA status without exposing private descriptions or attachments.
  - Guided multi-platform intake form with dynamic diagnostic fields per platform.
  - Evidence upload (`PNG`, `JPEG`, `WEBP`, `PDF`, up to 5 MB) stored outside `public/` behind authenticated authorization checks.
  - Public communication thread with Astrovia specialists.
- **Dedicated Admin Sign-In & Team Management (`/admin/login`, `/dashboard/users`):**
  - Staff-only login portal enforcing `AGENT` / `ADMIN` access on the server.
  - Admin user provisioning and role management synced with **Firebase Authentication** custom claims (`ADMIN`, `AGENT`, `CUSTOMER`).
- **Staff & Admin Case Queue (`/dashboard`):**
  - Searchable and filterable case queue by platform, status, priority, and SLA overdue state.
  - Case assignment, workflow pipeline (`SUBMITTED` → `TRIAGED` → `IN_PROGRESS` → `ESCALATED` → `AWAITING_CLIENT` → `RESOLVED` → `CLOSED`), external platform reference IDs, internal-only staff notes, and immutable audit trail.
- **Management Reports (`/dashboard/reports`):**
  - Filterable analytics by date range, platform, status, issue category, priority, and specialist.
  - KPI metrics (total cases, open queue, resolution rate, average resolution hours, overdue SLA count) and visual breakdowns.
  - RFC 4180 CSV export (with formula-injection neutralization) and print-ready PDF report layout.
- **Extensible Platform Catalog (`/dashboard/platforms`):**
  - Administrators can enable/disable platforms, configure SLA targets, and add new platforms without code changes.

## Security Design

- **Zero-Credential Storage Policy:** Ticket intake and comments validate against accidental inclusion of passwords, PINs, OTPs, and 2FA backup secrets.
- **Role-Based Access Control (RBAC):** Customers can only view and update their own tickets and `PUBLIC` comments; `INTERNAL` staff notes, cross-client queues, and management reports require `AGENT` or `ADMIN` roles.
- **Signed HTTP-only Sessions:** JWT cookies signed with `jose` (`HS256`) and password hashing via `bcryptjs`.

## Tech Stack

- Next.js 15 (App Router, TypeScript)
- Tailwind CSS v4
- Prisma ORM + SQLite (`file:./dev.db` for local development; PostgreSQL-ready)
- Zod v4 validation, Vitest automated tests

## Local Development Setup

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
   Update `AUTH_SECRET` in `.env` with a strong random secret before production use.
   To enable outbound transactional emails via **Resend**, set `RESEND_API_KEY`, `EMAIL_FROM` (verified domain in production), and `APP_BASE_URL` in `.env`. When `RESEND_API_KEY` is left empty in local development, email delivery is safely skipped without blocking ticket operations.

2. Install dependencies and initialize the database:
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

### Local Development Seed Accounts (Dev Only)

> Change or remove seed users before deploying to any shared or production environment.

- **Admin:** `admin@astrovia.local` / `Admin1234!`
- **Agent 1:** `agent1@astrovia.local` / `Agent1234!`
- **Agent 2:** `agent2@astrovia.local` / `Agent1234!`
- **Customer:** `client@astrovia.local` / `Client1234!`

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
