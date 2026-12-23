# OfficialCare: hand-over guide for the programmer

This is the OfficialCare app built on the NutriCare code base (Next.js 16, TypeScript,
PostgreSQL with Drizzle). The app lives in `frontend/`. Everything is one Next.js
project: pages, API routes and database code. There is no separate backend.

## Ground rules (from the owner)

- **No patient records.** The database holds only health-worker accounts, clinics,
  clinic memberships, meal plan templates, saved recipes, reference content,
  admin settings, an activity log and anonymous monthly usage totals.
  Every assessment, growth check, lab interpretation and meal plan for a person
  is worked out in the browser and kept only in page memory. Do not add patient
  tables, browser storage (localStorage, IndexedDB) or logging of what users type.
  `tests/unit/privacy.test.ts` checks this; keep it passing.
- **The app is free.** `src/lib/free.ts` sets `FREE_FOR_EVERYONE = true`. Support
  (`/support`) is voluntary and unlocks nothing. Old payment and plan pages are kept
  but hidden; `/subscription`, `/payment` and `/billing` redirect to `/support`.
- Kept out on purpose: Fenton preterm charts, UCT and SA renal exchange lists,
  Fresubin product data, the UNICEF IYCF card, unconfirmed photos.
- No visible mention of AI or Claude, and no licence or sources page for users.

## Run it locally

```bash
cd frontend
cp .env.local.example .env.local      # then fill in the values (see below)
docker compose -f ../docker-compose.yml up -d   # or any PostgreSQL 16
npm install
npm run db:migrate                    # applies drizzle/*.sql
npm run dev                           # http://localhost:3000
```

`npm run dev` first runs `scripts/ensure-schema.sql`, which creates any missing
table. Keep that file in step with `src/lib/schema.ts` when you change the schema.
Migrations are plain SQL files in `drizzle/` listed in `drizzle/meta/_journal.json`.
The newest are 0019 (removes patient tables), 0020 (removes practice tables) and
0021 (usage counts).

The first admin: register normally, then set `role = 'admin'` on that user's row in
the `users` table directly in the database (`users.role` is platform access; the
work role a person picks is `user_profiles.role_selected`).

## Environment variables

| Name | Needed | What for |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_SECRET` | yes | Long random string that signs sign-in tokens |
| `APP_ORIGIN`, `NEXT_PUBLIC_APP_ORIGIN` | production | Full site address, used in reset links |
| `RESEND_API_KEY`, `EMAIL_FROM` | production | Sign-in codes and password-reset emails |
| `GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | optional | Sign in with Google |
| `BLOB_READ_WRITE_TOKEN` | production, if admins upload pictures | Vercel Blob storage |
| `MFA_POLICY`, `NEXT_PUBLIC_MFA_POLICY` | optional | `off`, `optional` (default) or `required` two-step sign-in |
| `NEXT_PUBLIC_API_URL` | yes | Keep as `/api` |

**Security:** the Resend key that came with the original zip was live. It has been
removed from this copy, and the owner should create a new key in Resend and delete
the old one. Never commit `.env.local`.

## Hosting

Any Node 22 host with PostgreSQL works. On Vercel: import the repository with the
root directory set to `frontend`, add the variables above, and use a managed
PostgreSQL (Neon, Supabase, Vercel Postgres). Run `npm run db:migrate` against the
production database once before the first deploy and after every new migration.
**Deploying over the existing Vercel project (nutricare-lilac.vercel.app):** this code
is the same project as that site, so it can be deployed there (branch `officialcare-edition`,
root directory `frontend`). Before running migrations on that database, take a full
backup: migrations 0019 and 0020 permanently delete the old patient, appointment and
practice tables and their rows. Remove the old cron job in the Vercel dashboard if it
is still listed.

`vercel.json` has no cron jobs (appointment reminders were removed with patient records).

## Checks before every release

```bash
npx tsc --noEmit
npm run lint            # 0 errors expected (some old warnings remain)
npm test                # 71 unit tests: clinical golden cases + privacy checks
npm run build
# end-to-end (needs a running build and a test admin account):
npx next start -p 3100 &
E2E_EMAIL=... E2E_PASSWORD=... PLAYWRIGHT_CHROME=/path/to/chrome npm run test:e2e   # 23 tests
```

The clinical tests compare results with fixed answers from the original OfficialCare
app. If one fails after a change, the change altered a clinical result: check it
with the owner before updating the fixture.

## Where things are

- `src/oc/`: the OfficialCare tools (adult and child assessment, growth, child
  formulas, labs and medicines, knowledge hub, foods and meal plan, education,
  Learning Centre, Support, About, home screen, privacy policy, impact page).
  Clinical engines are in `src/oc/lib/clinical/`, reference data in `src/oc/lib/data/`.
- `src/app/(authed)/`: signed-in pages. `src/app/(auth)/` sign-in screens.
  Public pages: `/privacy`, `/impact`, `/about-officialcare`, `/offline`.
- `src/lib/schema.ts`: the database tables.
- `public/sw.js`: offline support. It keeps pages, scripts, pictures and the food
  table (`/api/foods/table`) on the device, and no other API answer. The sign-in
  screens empty it.
- `src/components/idle-guard.tsx`: clears open tools and signs out after 60 minutes
  without use (the privacy policy promises this).
- Activity log entries older than two years are deleted automatically
  (`src/lib/audit.server.ts`).
- `preview/`: builds a single-file preview of the screens for the owner
  (`npm run build && npm run preview:build`). Not part of the live app.

## Still open for the owner

- QECH hospital portions: served weights for Likuni phala and beef, and four
  ration-scale amounts the kitchen should confirm.
- Chichewa education text needs a review by a Chichewa-speaking nutritionist.
- Privacy policy and terms need a Malawian lawyer's review.
- WHO growth standards and the Malawi food table and CMAM guidance are used with
  the owner accepting the licensing risk; the owner may write to WHO for permission.
