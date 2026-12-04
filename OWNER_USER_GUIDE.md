# NutriCare — Owner User Guide

**Audience:** System owner and clinical reviewers  
**Purpose:** How to sign in, choose a workspace, and move through the main parts of NutriCare  
**Companion document:** `OWNER_STATUS_REPORT.md` (delivery status and known gaps)

---

## 1. What NutriCare is

NutriCare is a **nutrition care workspace** for Malawi. It supports the **ADIME** process:

1. **Assessment**  
2. **Diagnosis** (nutrition diagnosis)  
3. **Intervention**  
4. **Monitoring & evaluation**

It also includes a formula library, food database, education materials, meal planning tools, appointments, and a patient portal.

**Important:** NutriCare is **clinical decision support**. It does not diagnose disease, prescribe medicines, or replace professional judgement or national guidelines. Targets and Z-scores must always be checked against the patient’s full clinical picture.

---

## 2. First-time setup

### 2.1 Create an account and sign in

1. Open the app URL (local demo: usually `http://localhost:3000`).  
2. Choose **Register** or **Log in**.  
3. Sign in with email and password (Google sign-in is available when configured).  
4. If MFA (authenticator app) is enabled for the account, complete the one-time code when prompted.

### 2.2 Onboarding — choose your workspace

After the first successful sign-in you are taken to **Set up your workspace**. Pick how you will use NutriCare:

| Role | Best for | What opens |
|------|----------|------------|
| **Dietitian / Nutritionist** | Clinic or hospital practice | Patients, ADIME, appointments, reports |
| **Nutrition & Dietetics Student** | Training | Formula tutorials, simulated cases, practice tools |
| **Patient** | Someone following a care plan | My care portal (logs, plan, progress) |
| **Clinic Administrator** | Overseeing a clinic service | Clinic team and shared clinic view |

Complete:

- Full name, phone, district  
- Clinic / hospital (optional picker)  
- Title and registration number (professionals)  
- Privacy consent checkbox  

Then select **Finish setup**. A **premium trial** (typically 30 days) starts when setup completes.

You can change role and profile details later under **Settings**.

---

## 3. Finding your way around

### 3.1 Main menu

Use the side menu (desktop) or **Open menu** (mobile). Items depend on your role. Groups are:

**Workspace** — day-to-day work (Dashboard, Patients, Appointments, Clinical modules, Recipes, Meal plans, Learning…)  
**Knowledge base** — Formula library, Food database, Education library  
**Account** — Plans & trial, Manual payment, Settings, About (Administration appears for platform admins)

### 3.2 Bottom quick links (mobile)

On small screens, shortcuts for **Dashboard**, **Patients**, **Formula**, and **Learning** sit at the bottom.

### 3.3 Connection status

In the shell you will see either:

- **Online · records save as you go** — changes write to the server immediately  
- **Offline · showing saved data, new entries wait** — recently opened records stay available; new ADIME entries queue and sync when you reconnect  

Auth, payments, invites, and admin actions still need a network connection. Before fieldwork, open the patient record once while online so it is cached (see **Settings → Offline readiness**).

---

## 4. Dietitian / Nutritionist workflow (core path)

This is the main path for clinical review of the product.

### 4.1 Dashboard

Home overview: trial status, shortcuts into patients, formulas, and learning. Some summary figures may be illustrative on a fresh account until you have real data.

### 4.2 Register a patient

1. Open **Patients & ADIME**.  
2. Select **Register patient**.  
3. Enter at least: name, MRN, sex, and preferably **date of birth**.  
4. For preterm infants, enter **gestational age (weeks)** so WHO scoring can use corrected age under 24 months chronological age.  
5. Link **clinical modules** (e.g. Paediatrics, Diabetes) so assessment prompts and suggested labs appear on the record.  
6. Confirm consent to store the record, then save.

Patient records are **private to the clinician who created them** (and platform administrators).

### 4.3 Open a patient record (ADIME tabs)

From the patients list, open a name. Tabs across the top of the record:

| Tab | What you do |
|-----|-------------|
| **Assessment** | Anthropometry, labs, clinical findings, diet history; save visits |
| **Diagnosis** | Nutrition diagnosis (PES-style documentation) |
| **Intervention** | Goals, energy/protein targets, education, review date |
| **Dietary intake** | Structured recall / intake documentation |
| **Monitoring & evaluation** | Dated observations, trends, goal evaluation |
| **Timeline** | Chronological view of the care episode |

Header actions on the record:

- **Share plan** — share a care plan with a linked patient account (when email is set)  
- **Schedule** — book a review appointment  
- **Printable report** — generate a summary for printing or sharing  

### 4.4 Assessment — anthropometry and growth

On **Assessment**:

1. Enter **weight**, **height** and/or **length** (prefer length under 2 years), **MUAC**, and **head circumference** as relevant.  
2. Calculated displays update for BMI, weight change, and MUAC classification (display aids — not stand-alone diagnoses).  
3. For children and adolescents with DOB + sex, **WHO growth Z-scores** appear when measurements are entered (bundled LMS tables; WFA to 10 years; HFA/BMI to 19 years; HCFA to 60 months; WFL 45–110 cm).  
4. Preterm note: WHO uses **corrected age** when gestational age is recorded and chronological age is under 24 months.  
5. **Fenton 2013** preterm Z-scores remain **planned** until licensed LMS tables are installed by the technical team.  
6. Use module prompts (e.g. Paediatrics) and common labs, then **Save assessment**. History of prior visits stays on the same page.

### 4.5 Monitoring & evaluation

1. Open **Monitoring & evaluation**.  
2. Add a **dated observation** (weight, height, MUAC, intake, notes).  
3. Charts show trends over the selected period (e.g. last 6 months).  
4. When DOB and sex are present, the **WHO growth chart** plots assessments and observations against reference curves.  
5. After an intervention exists, use the evaluation section to record whether goals were met and set a next review date.

### 4.6 Appointments

**Appointments** lists scheduled reviews. From a patient record, **Schedule** creates a follow-up. Reminder emails depend on production email configuration.

---

## 5. Knowledge base tools

### 5.1 Formula library

**Formula library** lists clinical equations with status:

- **Available** — published source, applicability notes, limitations, and built-in self-check tests  
- **Planned** — not enabled (e.g. Fenton until LMS licence drop-in)

Open a formula to enter inputs, **Calculate**, read the worked example, and confirm self-check results (e.g. WHO growth Z-scores: 5/5 tests).

### 5.2 Food database

Search and inspect food composition entries used in dietary work and practice tools. Attribution follows the configured food data model (e.g. MAFOODS-related content where present).

### 5.3 Education library

Patient-facing or clinician education topics you can browse and use alongside interventions.

### 5.4 Clinical modules

**Clinical modules** lists condition packs (diabetes, hypertension, renal, cardiovascular, HIV, liver, cancer, burns, paediatrics, maternal, sports). Linking modules on a patient surfaces prompts inside ADIME — they are reasoning aids, not treatment protocols.

### 5.5 Recipe calculator and meal planner

- **Recipe calculator** — build recipes and see nutrient estimates from the food database.  
- **Meal planner** — organise meals and related shopping / plan artefacts for a patient or teaching case.

---

## 6. Other workspaces (brief)

### 6.1 Student

Use **Learning & practice** and **Food composition practice** for tutorials and simulated cases. Clinical patient records for live patients remain with professionals; students work with practice material.

### 6.2 Patient portal (**My care**)

When signed in as a patient (or after a plan is shared), the portal supports viewing the care plan and logging food, water, and weight progress according to what has been enabled for that account.

### 6.3 Clinic administrator

**Clinic team** supports overseeing membership and clinic-level activity for your institution. Day-to-day ADIME charting is still done by professionals who own the patient records.

### 6.4 Platform administrator

**Administration** (admin role only) covers users, plans, payment approvals, content, and audit-style oversight. Use this for operational control of the deployed instance, not for routine clinical charting.

---

## 7. Account, trial, and privacy

### 7.1 Plans & trial

**Plans & trial** shows trial days remaining and plan options. After the trial, basic access may continue while premium features pause until a subscription is approved.

### 7.2 Manual payment

**Manual payment** is for submitting proof of mobile money or bank payment for administrator review (Airtel / TNM / bank details come from app settings).

### 7.3 Settings & privacy

Under **Settings** you can:

- Update role, name, phone, clinic, district, title  
- Change password  
- See privacy consent status  
- **Export my data (JSON)**  
- Request account deletion (reviewed by an administrator — not immediate)  
- Read **Offline readiness** guidance  
- Sign out  

### 7.4 About

**About** summarises product purpose, modules, formula sourcing, privacy, and offline behaviour, plus support contacts when configured.

---

## 8. Suggested demo path for the owner (30–40 minutes)

Use this sequence to exercise the product end-to-end:

1. **Register / log in** as a Dietitian and finish onboarding.  
2. Confirm **Dashboard** and trial banner.  
3. **Register a paediatric patient** with DOB, sex, gestational age (if preterm), and Paediatrics module.  
4. On **Assessment**, enter weight, length, and head circumference → confirm **WHO Z-scores** appear.  
5. Save the assessment; open **Monitoring** → confirm charts and WHO growth chart.  
6. Add a short **Intervention** with energy/protein targets and a review date.  
7. Open **Formula library** → open **Growth Z-scores (WHO)** → confirm Calculate and “5 / 5” self-check.  
8. Glance at **Food database**, **Education**, and **Settings → Offline readiness**.  
9. Optionally schedule an appointment and open **Printable report**.

---

## 9. Things to keep in mind

| Topic | Note |
|-------|------|
| Clinical safety | Display calculations and Z-scores support assessment; they are not diagnoses. |
| Record privacy | Live patient records belong to the creating clinician (+ admins). |
| Offline | Cache the patient while online before field use; sync when back online. |
| Fenton preterm charts | Licence-gated; not bundled until LMS tables are obtained and built in. |
| Email / reminders | Depend on production email (e.g. Resend) and cron configuration. |
| Uploads | Large file uploads may be limited by hosting (e.g. Vercel body size). |

---

## 10. Where to get help inside the product

- **About** — product description and support contacts  
- **Settings** — privacy, export, offline notes  
- Formula dialog **Reference / Applicability / Limitations** — per calculation  
- Module banners on ADIME screens — assessment focus and red flags for linked conditions  

For deployment, environment variables, and known technical gaps before production go-live, use **`OWNER_STATUS_REPORT.md`** and the project **`README.md`**.

---

*NutriCare · Nutrition care platform for Malawi · Clinical decision support only*
