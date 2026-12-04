# NutriCare

A **Next.js-only** full-stack app. There is no FastAPI, Express, or other separate backend — all server logic runs as Next.js App Router route handlers under `/api/*`, so the whole product can deploy on **Vercel**.

## Stack

| Layer | Choice |
|-------|--------|
| App + API | Next.js (App Router, TypeScript, Tailwind) |
| Hosting | Vercel (frontend + serverless `/api` routes) |
| ORM | Drizzle + `postgres` |
| Database | PostgreSQL (Docker locally; Neon / Supabase / Vercel Postgres in production) |
| Auth | Email/password + optional Google, HttpOnly JWT cookie |

## Project structure

```
NutriCare/
├── docker-compose.yml   # Local Postgres only (not used on Vercel)
├── package.json         # Proxies scripts into frontend/
├── frontend/            # Entire Next.js app (UI + API + Drizzle)
│   ├── src/app/         # Pages + /api route handlers
│   ├── src/lib/         # DB, schema, auth, domain logic
│   ├── drizzle/         # Versioned SQL migrations (drizzle-kit)
│   └── scripts/         # migrate / baseline / legacy ensure helpers
└── README.md
```

## Prerequisites

- Node.js 20+
- Docker Desktop (local Postgres only)

## Local setup

### 1. Start PostgreSQL

```bash
docker compose up -d
```

### 2. Install & sync schema

```bash
npm --prefix frontend install
cp frontend/.env.local.example frontend/.env.local   # if you don't already have .env.local
npm run db:migrate
```

If this database was already created with `db:ensure` / `db:push` and migrate fails on existing tables, baseline once then continue with migrate:

```bash
npm run db:baseline
```

### 3. Run the app

```bash
npm run dev
```

- App: http://localhost:3000
- Health: http://localhost:3000/api/health
- Auth: `/login`, `/register`

### Database commands

| Script | Purpose |
|--------|---------|
| `npm run db:generate` | Create a new migration from `src/lib/schema.ts` |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:baseline` | Mark pending migrations applied without running SQL (existing DBs) |
| `npm run db:push` | Dev-only schema push (no migration history) |
| `npm run db:ensure` | Legacy SQL bootstrap (prefer migrate) |

## Vercel deployment

Vercel runs **only** the Next.js app. Point the project at the `frontend` directory and attach a hosted Postgres database (Vercel does not run `docker-compose`).

1. Create a hosted Postgres database (Neon, Supabase, Vercel Postgres, etc.).
2. In the Vercel project:
   - **Root Directory:** `frontend`
   - Set environment variables (see below)
3. Deploy.
4. Against production `DATABASE_URL`, run once:

```bash
npm run db:migrate
```

### Environment variables

| Variable | Required | Notes |
|----------|----------|--------|
| `DATABASE_URL` | Yes | Hosted Postgres connection string |
| `JWT_SECRET` | Yes | Long random secret (do not use the dev default) |
| `NEXT_PUBLIC_API_URL` | Usually `/api` | Browser API base path |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_ID` | Optional | Google sign-in |
| `APP_ORIGIN` / `NEXT_PUBLIC_APP_ORIGIN` | Yes in production | Absolute app URL for password-reset and appointment email links (e.g. `https://nutricare-lilac.vercel.app`) |
| `RESEND_API_KEY` | Yes for production email | Resend API key for verification, password-reset, and appointment emails |
| `EMAIL_FROM` | Yes for production email | Verified Resend sender, e.g. `NutriCare <no-reply@nutricare.mw>` |
| `CRON_SECRET` | Yes for production cron | Bearer secret for `/api/cron/appointment-reminders` (set the same value in Vercel) |
| `BLOB_READ_WRITE_TOKEN` | Yes for production uploads | Vercel Blob read-write token for durable image storage |

## Auth endpoints

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/auth/register` | Email/password signup (sends a verification code; no session yet) |
| POST | `/api/auth/login` | Email/password login |
| POST | `/api/auth/verify-email` | Verify signup code and create a session |
| POST | `/api/auth/resend-verification` | Resend an email verification code |
| POST | `/api/auth/google` | Google access-token sign-in |
| GET | `/api/auth/me` | Current session |
| POST | `/api/auth/logout` | Clear session cookie |
| POST | `/api/auth/forgot-password` | Email a one-hour password-reset link (generic response either way) |
| POST | `/api/auth/reset-password` | Consume reset token and set a new password |

Sessions use an HttpOnly `auth_token` cookie.

## Appointment reminders

- Scheduling an appointment emails a confirmation when the patient has a portal email.
- A Vercel cron job (`frontend/vercel.json`) calls `GET /api/cron/appointment-reminders` daily at 06:00 UTC with `Authorization: Bearer $CRON_SECRET`.
- The job emails patients whose appointment is **tomorrow**, status `scheduled`, and `reminder_sent_at` is still empty.
- Clinicians see live overdue/upcoming counts on the Dashboard and manage them at `/appointments`.

## Uploads, export and audit

- `POST /api/uploads` stores images in **Vercel Blob** when `BLOB_READ_WRITE_TOKEN` is set (required in production). Local development falls back to `public/uploads`.
- `POST /api/account/export` returns account, profile, subscriptions, payments, MFA factors (no secrets), portal logs, care plans, appointments, owned/linked patients and ADIME clinical records.
- Audit logs cover auth (login/logout/password reset/MFA), patient CRUD, assessment/intervention/monitoring mutations, uploads, account export, and existing admin reference-data actions.
- Login, forgot-password and MFA verify are rate-limited. Password reset bumps `users.session_version` so outstanding JWTs stop working. Self-service profiles cannot claim `clinic_admin` (admin grant only).
- Admin invites email a 7-day set-password link via Resend. Google/invite accounts can set a password in Settings (or via forgot-password). Clinic administrators manage their team at `/clinic`.
