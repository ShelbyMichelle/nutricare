# NutriCare — Development Status Report

**Prepared for:** System owner  
**Prepared by:** Development team  
**Date:** 27 November 2026  
**Purpose:** Summary of what can be delivered now, what remains incomplete, and recommended next decisions

---

## 1. Executive summary

NutriCare is a **Next.js-only full-stack clinical nutrition application**. UI and backend both live in one Next.js codebase (App Router + `/api` route handlers + PostgreSQL). There is **no separate FastAPI/Express server**, by design, so the app can be hosted on **Vercel**.

The product is **substantially built** as a working application shell: authentication, patient/clinical workflows, food library, meal plans, learning modules, admin areas, and billing-related screens are present and backed by API routes and a Drizzle/Postgres schema.

It is **not yet production-hardened**. The next owner decisions should focus on security (API auth), hosted database + Vercel env, email delivery, and whether MFA and food reference data are required for go-live.

**Verdict for the owner:**  
You can review a **functional local demo** of the core product. You should **not** treat the current build as production-ready without the items in Section 4.

---

## 2. Architecture (what was built)

| Layer | Choice |
|-------|--------|
| App + API | Next.js (TypeScript, Tailwind, App Router) |
| Hosting target | Vercel (UI + serverless `/api`) |
| Database | PostgreSQL (Docker locally; hosted Postgres for production) |
| ORM | Drizzle |
| Auth | Email/password + optional Google sign-in; HttpOnly JWT cookie |
| MFA | Authenticator app (TOTP) only — SMS discarded per owner |

**Project layout (simplified):**

- `frontend/` — entire application (pages, API, domain logic)
- `docker-compose.yml` — local Postgres only
- Root `package.json` — proxies scripts into `frontend/`

---

## 3. What can be delivered / demonstrated now

### 3.1 Platform & hosting model
- Single Next.js codebase suitable for Vercel
- Local Postgres via Docker; schema bootstrap via `npm run db:ensure`
- README and `.env.local.example` documenting setup and production env vars

### 3.2 Authentication
- Register / login / logout
- Google sign-in (when Google client IDs are configured)
- Password forgot/reset token flow (reset link works; **email send not wired** — links are logged in development)
- Session via HttpOnly cookie
- MFA screens and APIs:
  - Authenticator app (TOTP) enrollment and verify
  - Trusted device (“remember this device”)
  - `/mfa` settings entry for managing factors

### 3.3 Clinical / product modules (UI + API surface present)
Approximately **80+ API routes** support areas including:
- Patients and ADIME-style clinical record tabs (assessment, diagnosis, intervention, monitoring, timeline, reports)
- Food composition library (import/admin paths; MAFOODS attribution model)
- Recipes and meal plans
- Formulas library (available vs planned formulas)
- Education / learning / student cases / food practice
- Portal, payments, subscriptions, onboarding, settings
- Admin areas (users, plans, payments, food data, content, audit)

### 3.4 Recent development work completed in this phase
- Auth UI ported from original Base44/TanStack auth components into Next.js
- MFA backend implemented so MFA no longer returns stub **501** responses
- README clarified as Next.js-only / Vercel-oriented
- Input icon/placeholder overlap fixed on MFA sign-in form

---

## 4. What is not ready / known gaps

### 4.1 Must address before production
1. **API authorization gaps** — many clinical/food CRUD APIs do not consistently require a signed-in session. This is a **privacy/security risk** for real patient data.
2. **Production secrets & database** — strong `JWT_SECRET`, hosted Postgres (Neon/Supabase/Vercel Postgres), correct Vercel root directory (`frontend`).
3. **File uploads on Vercel** — uploads currently write to local `public/uploads`, which does not persist on serverless; needs object storage (e.g. Vercel Blob / S3).
4. **Transactional email** — password reset and invites create tokens/links but do not send email yet.

### 4.2 Auth product gaps
5. **Google-only users have no password** — accounts created via Google cannot later “just type a password.” There is no “set password / link email login” flow yet. They must continue with Google until that is built.
6. **SMS MFA** — discarded; authenticator app only.\r\n7. **Email verification OTP on register** — not used; register creates a session immediately (different from the old Base44 flow).

### 4.3 Clinical / data completeness
8. **MAFOODS dataset** — owner confirmed authorised digital use. Load via `tools/prepare_mafoods_db_payload.py` then `tools/import_mafoods_db.mjs` (316 foods). Records import as unverified for admin review.
9. **WHO growth LMS** — 0–19y HFA/BMI, WFA to 10y, HCFA to 60 mo, plus WFL are bundled with live Z-scores and charts. Preterm: gestational age field + corrected-age WHO under 24 mo. Fenton 2013 LMS is licence-gated (drop-in via `tools/build-fenton-lms.mjs`). Some other formulas remain planned.
10. **Seed/demo content** — limited or absent for foods and education cases.
11. **Offline sync** — field-capture offline is implemented: IndexedDB cache of opened patients/ADIME, outbox for assessments/monitoring/diagnoses/interventions/evaluations, service worker shell, idempotent replay via `sync_ops`. Not full offline-first for all modules.
12. **Account export** — partially stubbed for some data types.

### 4.4 Engineering quality
13. No automated test suite of note.
14. ~~Drizzle migration history folder not established~~ — `frontend/drizzle/` + `db:migrate` / `db:generate` are in place (legacy `db:ensure` still available).
15. Some frontend lint purity issues remain in older UI components (unrelated to MFA work, which was lint-checked).

---

## 5. What the owner can expect in a demo

**Can show**
- Local app running (`npm run dev` + Docker Postgres)
- Sign-up / login (email, and Google if configured)
- Navigation through clinical and admin modules
- MFA setup via authenticator at `/mfa` (after signing in)
- Overall product look-and-feel and module coverage

**Should set expectations**
- Not a finished production deployment
- Patient data APIs need locking down before real clinic use
- Google vs password account linking is unfinished
- Reference nutrition datasets and some paediatric formulas need owner/content decisions

---

## 6. Recommended owner decisions

| Decision | Why it matters |
|----------|----------------|
| Approve Vercel + hosted Postgres as production shape | Matches current architecture |
| Prioritise API auth hardening | Required before any real patient data |
| Choose email provider (Resend/SendGrid/etc.) | Password reset & invites |
| Confirm whether MFA is required at go-live | Policy is configurable (`optional` / `required`) |
| MFA method | Authenticator app (TOTP) only — confirmed |
| Approve licensed MAFOODS / WHO data handling | Content & legal |
| Decide if Google users need password linking in v1 | Avoid support confusion |

---

## 7. Suggested near-term delivery plan

**Phase A — Demo-ready (done / nearly done)**  
Local runnable app, core modules, auth + MFA UI/backend, documentation.

**Phase B — Production gate (next)**  
1. Lock down API routes with session/role checks  
2. Hosted DB + Vercel env  
3. Email delivery  
4. Durable uploads  

**Phase C — Product completion**  
Password linking for Google accounts, seed data, remaining planned formulas/reference tables, tests.

---

## 8. Bottom line

You can be shown a **coherent, feature-rich NutriCare application** built as a modern Next.js/Vercel stack, with authentication and MFA in place and broad clinical module coverage.

What you should **not** yet approve as “live for clinics” is production security (API auth), email, durable storage, and reference-data completeness. Those are the clear next investment items.

---

*End of report*