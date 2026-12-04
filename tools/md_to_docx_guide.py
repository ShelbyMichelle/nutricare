"""Convert OWNER_USER_GUIDE.md content into a Word document."""

from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

OUT = Path(__file__).resolve().parents[1] / "NutriCare_Owner_User_Guide.docx"
GREEN = RGBColor(0x1B, 0x5E, 0x3B)


def add_runs(paragraph, text: str) -> None:
    parts = re.split(r"(\*\*[^*]+\*\*|`[^`]+`)", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            run = paragraph.add_run(part[2:-2])
            run.bold = True
        elif part.startswith("`") and part.endswith("`"):
            run = paragraph.add_run(part[1:-1])
            run.font.name = "Consolas"
            run.font.size = Pt(10)
        else:
            paragraph.add_run(part)


def set_cell_shading(cell, hex_color: str) -> None:
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), hex_color)
    shading.set(qn("w:val"), "clear")
    cell._tc.get_or_add_tcPr().append(shading)


def add_table(doc: Document, rows: list[list[str]]) -> None:
    table = doc.add_table(rows=len(rows), cols=len(rows[0]))
    table.style = "Table Grid"
    for r_idx, row in enumerate(rows):
        for c_idx, cell_text in enumerate(row):
            cell = table.rows[r_idx].cells[c_idx]
            cell.text = ""
            p = cell.paragraphs[0]
            add_runs(p, cell_text.strip())
            if r_idx == 0:
                for run in p.runs:
                    run.bold = True
                    run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                set_cell_shading(cell, "1B5E3B")
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.space_before = Pt(2)
    doc.add_paragraph()


def numbered(doc: Document, items: list[str]) -> None:
    for item in items:
        p = doc.add_paragraph(style="List Number")
        add_runs(p, item)


def bullets(doc: Document, items: list[str]) -> None:
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        add_runs(p, item)


def para(doc: Document, text: str) -> None:
    p = doc.add_paragraph()
    add_runs(p, text)


def main() -> None:
    doc = Document()
    for section in doc.sections:
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1)
        section.right_margin = Inches(1)

    styles = doc.styles
    styles["Normal"].font.name = "Calibri"
    styles["Normal"].font.size = Pt(11)
    for i in range(1, 4):
        try:
            h = styles[f"Heading {i}"]
            h.font.color.rgb = GREEN
            h.font.name = "Calibri"
        except Exception:
            pass

    title = doc.add_heading("NutriCare — Owner User Guide", level=0)
    for run in title.runs:
        run.font.color.rgb = GREEN

    for label, value in [
        ("Audience:", "System owner and clinical reviewers"),
        (
            "Purpose:",
            "How to sign in, choose a workspace, and move through the main parts of NutriCare",
        ),
        (
            "Companion document:",
            "OWNER_STATUS_REPORT.md (delivery status and known gaps)",
        ),
    ]:
        p = doc.add_paragraph()
        r = p.add_run(label + " ")
        r.bold = True
        p.add_run(value)
        p.paragraph_format.space_after = Pt(2)

    doc.add_paragraph()

    doc.add_heading("1. What NutriCare is", level=1)
    para(
        doc,
        "NutriCare is a **nutrition care workspace** for Malawi. It supports the **ADIME** process:",
    )
    numbered(
        doc,
        [
            "**Assessment**",
            "**Diagnosis** (nutrition diagnosis)",
            "**Intervention**",
            "**Monitoring & evaluation**",
        ],
    )
    para(
        doc,
        "It also includes a formula library, food database, education materials, meal planning tools, appointments, and a patient portal.",
    )
    para(
        doc,
        "**Important:** NutriCare is **clinical decision support**. It does not diagnose disease, prescribe medicines, or replace professional judgement or national guidelines. Targets and Z-scores must always be checked against the patient’s full clinical picture.",
    )

    doc.add_heading("2. First-time setup", level=1)
    doc.add_heading("2.1 Create an account and sign in", level=2)
    numbered(
        doc,
        [
            "Open the app URL (local demo: usually `http://localhost:3000`).",
            "Choose **Register** or **Log in**.",
            "Sign in with email and password (Google sign-in is available when configured).",
            "If MFA (authenticator app) is enabled for the account, complete the one-time code when prompted.",
        ],
    )

    doc.add_heading("2.2 Onboarding — choose your workspace", level=2)
    para(
        doc,
        "After the first successful sign-in you are taken to **Set up your workspace**. Pick how you will use NutriCare:",
    )
    add_table(
        doc,
        [
            ["Role", "Best for", "What opens"],
            [
                "Dietitian / Nutritionist",
                "Clinic or hospital practice",
                "Patients, ADIME, appointments, reports",
            ],
            [
                "Nutrition & Dietetics Student",
                "Training",
                "Formula tutorials, simulated cases, practice tools",
            ],
            [
                "Patient",
                "Someone following a care plan",
                "My care portal (logs, plan, progress)",
            ],
            [
                "Clinic Administrator",
                "Overseeing a clinic service",
                "Clinic team and shared clinic view",
            ],
        ],
    )
    para(doc, "Complete:")
    bullets(
        doc,
        [
            "Full name, phone, district",
            "Clinic / hospital (optional picker)",
            "Title and registration number (professionals)",
            "Privacy consent checkbox",
        ],
    )
    para(
        doc,
        "Then select **Finish setup**. A **premium trial** (typically 30 days) starts when setup completes.",
    )
    para(doc, "You can change role and profile details later under **Settings**.")

    doc.add_heading("3. Finding your way around", level=1)
    doc.add_heading("3.1 Main menu", level=2)
    para(
        doc,
        "Use the side menu (desktop) or **Open menu** (mobile). Items depend on your role. Groups are:",
    )
    bullets(
        doc,
        [
            "**Workspace** — day-to-day work (Dashboard, Patients, Appointments, Clinical modules, Recipes, Meal plans, Learning…)",
            "**Knowledge base** — Formula library, Food database, Education library",
            "**Account** — Plans & trial, Manual payment, Settings, About (Administration appears for platform admins)",
        ],
    )

    doc.add_heading("3.2 Bottom quick links (mobile)", level=2)
    para(
        doc,
        "On small screens, shortcuts for **Dashboard**, **Patients**, **Formula**, and **Learning** sit at the bottom.",
    )

    doc.add_heading("3.3 Connection status", level=2)
    para(doc, "In the shell you will see either:")
    bullets(
        doc,
        [
            "**Online · records save as you go** — changes write to the server immediately",
            "**Offline · showing saved data, new entries wait** — recently opened records stay available; new ADIME entries queue and sync when you reconnect",
        ],
    )
    para(
        doc,
        "Auth, payments, invites, and admin actions still need a network connection. Before fieldwork, open the patient record once while online so it is cached (see **Settings → Offline readiness**).",
    )

    doc.add_heading("4. Dietitian / Nutritionist workflow (core path)", level=1)
    para(doc, "This is the main path for clinical review of the product.")

    doc.add_heading("4.1 Dashboard", level=2)
    para(
        doc,
        "Home overview: trial status, shortcuts into patients, formulas, and learning. Some summary figures may be illustrative on a fresh account until you have real data.",
    )

    doc.add_heading("4.2 Register a patient", level=2)
    numbered(
        doc,
        [
            "Open **Patients & ADIME**.",
            "Select **Register patient**.",
            "Enter at least: name, MRN, sex, and preferably **date of birth**.",
            "For preterm infants, enter **gestational age (weeks)** so WHO scoring can use corrected age under 24 months chronological age.",
            "Link **clinical modules** (e.g. Paediatrics, Diabetes) so assessment prompts and suggested labs appear on the record.",
            "Confirm consent to store the record, then save.",
        ],
    )
    para(
        doc,
        "Patient records are **private to the clinician who created them** (and platform administrators).",
    )

    doc.add_heading("4.3 Open a patient record (ADIME tabs)", level=2)
    para(doc, "From the patients list, open a name. Tabs across the top of the record:")
    add_table(
        doc,
        [
            ["Tab", "What you do"],
            [
                "Assessment",
                "Anthropometry, labs, clinical findings, diet history; save visits",
            ],
            ["Diagnosis", "Nutrition diagnosis (PES-style documentation)"],
            [
                "Intervention",
                "Goals, energy/protein targets, education, review date",
            ],
            ["Dietary intake", "Structured recall / intake documentation"],
            [
                "Monitoring & evaluation",
                "Dated observations, trends, goal evaluation",
            ],
            ["Timeline", "Chronological view of the care episode"],
        ],
    )
    para(doc, "Header actions on the record:")
    bullets(
        doc,
        [
            "**Share plan** — share a care plan with a linked patient account (when email is set)",
            "**Schedule** — book a review appointment",
            "**Printable report** — generate a summary for printing or sharing",
        ],
    )

    doc.add_heading("4.4 Assessment — anthropometry and growth", level=2)
    para(doc, "On **Assessment**:")
    numbered(
        doc,
        [
            "Enter **weight**, **height** and/or **length** (prefer length under 2 years), **MUAC**, and **head circumference** as relevant.",
            "Calculated displays update for BMI, weight change, and MUAC classification (display aids — not stand-alone diagnoses).",
            "For children and adolescents with DOB + sex, **WHO growth Z-scores** appear when measurements are entered (bundled LMS tables; WFA to 10 years; HFA/BMI to 19 years; HCFA to 60 months; WFL 45–110 cm).",
            "Preterm note: WHO uses **corrected age** when gestational age is recorded and chronological age is under 24 months.",
            "**Fenton 2013** preterm Z-scores remain **planned** until licensed LMS tables are installed by the technical team.",
            "Use module prompts (e.g. Paediatrics) and common labs, then **Save assessment**. History of prior visits stays on the same page.",
        ],
    )

    doc.add_heading("4.5 Monitoring & evaluation", level=2)
    numbered(
        doc,
        [
            "Open **Monitoring & evaluation**.",
            "Add a **dated observation** (weight, height, MUAC, intake, notes).",
            "Charts show trends over the selected period (e.g. last 6 months).",
            "When DOB and sex are present, the **WHO growth chart** plots assessments and observations against reference curves.",
            "After an intervention exists, use the evaluation section to record whether goals were met and set a next review date.",
        ],
    )

    doc.add_heading("4.6 Appointments", level=2)
    para(
        doc,
        "**Appointments** lists scheduled reviews. From a patient record, **Schedule** creates a follow-up. Reminder emails depend on production email configuration.",
    )

    doc.add_heading("5. Knowledge base tools", level=1)
    doc.add_heading("5.1 Formula library", level=2)
    para(doc, "**Formula library** lists clinical equations with status:")
    bullets(
        doc,
        [
            "**Available** — published source, applicability notes, limitations, and built-in self-check tests",
            "**Planned** — not enabled (e.g. Fenton until LMS licence drop-in)",
        ],
    )
    para(
        doc,
        "Open a formula to enter inputs, **Calculate**, read the worked example, and confirm self-check results (e.g. WHO growth Z-scores: 5/5 tests).",
    )

    doc.add_heading("5.2 Food database", level=2)
    para(
        doc,
        "Search and inspect food composition entries used in dietary work and practice tools. Attribution follows the configured food data model (e.g. MAFOODS-related content where present).",
    )

    doc.add_heading("5.3 Education library", level=2)
    para(
        doc,
        "Patient-facing or clinician education topics you can browse and use alongside interventions.",
    )

    doc.add_heading("5.4 Clinical modules", level=2)
    para(
        doc,
        "**Clinical modules** lists condition packs (diabetes, hypertension, renal, cardiovascular, HIV, liver, cancer, burns, paediatrics, maternal, sports). Linking modules on a patient surfaces prompts inside ADIME — they are reasoning aids, not treatment protocols.",
    )

    doc.add_heading("5.5 Recipe calculator and meal planner", level=2)
    bullets(
        doc,
        [
            "**Recipe calculator** — build recipes and see nutrient estimates from the food database.",
            "**Meal planner** — organise meals and related shopping / plan artefacts for a patient or teaching case.",
        ],
    )

    doc.add_heading("6. Other workspaces (brief)", level=1)
    doc.add_heading("6.1 Student", level=2)
    para(
        doc,
        "Use **Learning & practice** and **Food composition practice** for tutorials and simulated cases. Clinical patient records for live patients remain with professionals; students work with practice material.",
    )

    doc.add_heading("6.2 Patient portal (My care)", level=2)
    para(
        doc,
        "When signed in as a patient (or after a plan is shared), the portal supports viewing the care plan and logging food, water, and weight progress according to what has been enabled for that account.",
    )

    doc.add_heading("6.3 Clinic administrator", level=2)
    para(
        doc,
        "**Clinic team** supports overseeing membership and clinic-level activity for your institution. Day-to-day ADIME charting is still done by professionals who own the patient records.",
    )

    doc.add_heading("6.4 Platform administrator", level=2)
    para(
        doc,
        "**Administration** (admin role only) covers users, plans, payment approvals, content, and audit-style oversight. Use this for operational control of the deployed instance, not for routine clinical charting.",
    )

    doc.add_heading("7. Account, trial, and privacy", level=1)
    doc.add_heading("7.1 Plans & trial", level=2)
    para(
        doc,
        "**Plans & trial** shows trial days remaining and plan options. After the trial, basic access may continue while premium features pause until a subscription is approved.",
    )

    doc.add_heading("7.2 Manual payment", level=2)
    para(
        doc,
        "**Manual payment** is for submitting proof of mobile money or bank payment for administrator review (Airtel / TNM / bank details come from app settings).",
    )

    doc.add_heading("7.3 Settings & privacy", level=2)
    para(doc, "Under **Settings** you can:")
    bullets(
        doc,
        [
            "Update role, name, phone, clinic, district, title",
            "Change password",
            "See privacy consent status",
            "**Export my data (JSON)**",
            "Request account deletion (reviewed by an administrator — not immediate)",
            "Read **Offline readiness** guidance",
            "Sign out",
        ],
    )

    doc.add_heading("7.4 About", level=2)
    para(
        doc,
        "**About** summarises product purpose, modules, formula sourcing, privacy, and offline behaviour, plus support contacts when configured.",
    )

    doc.add_heading(
        "8. Suggested demo path for the owner (30–40 minutes)", level=1
    )
    para(doc, "Use this sequence to exercise the product end-to-end:")
    numbered(
        doc,
        [
            "**Register / log in** as a Dietitian and finish onboarding.",
            "Confirm **Dashboard** and trial banner.",
            "**Register a paediatric patient** with DOB, sex, gestational age (if preterm), and Paediatrics module.",
            "On **Assessment**, enter weight, length, and head circumference → confirm **WHO Z-scores** appear.",
            "Save the assessment; open **Monitoring** → confirm charts and WHO growth chart.",
            "Add a short **Intervention** with energy/protein targets and a review date.",
            'Open **Formula library** → open **Growth Z-scores (WHO)** → confirm Calculate and “5 / 5” self-check.',
            "Glance at **Food database**, **Education**, and **Settings → Offline readiness**.",
            "Optionally schedule an appointment and open **Printable report**.",
        ],
    )

    doc.add_heading("9. Things to keep in mind", level=1)
    add_table(
        doc,
        [
            ["Topic", "Note"],
            [
                "Clinical safety",
                "Display calculations and Z-scores support assessment; they are not diagnoses.",
            ],
            [
                "Record privacy",
                "Live patient records belong to the creating clinician (+ admins).",
            ],
            [
                "Offline",
                "Cache the patient while online before field use; sync when back online.",
            ],
            [
                "Fenton preterm charts",
                "Licence-gated; not bundled until LMS tables are obtained and built in.",
            ],
            [
                "Email / reminders",
                "Depend on production email (e.g. Resend) and cron configuration.",
            ],
            [
                "Uploads",
                "Large file uploads may be limited by hosting (e.g. Vercel body size).",
            ],
        ],
    )

    doc.add_heading("10. Where to get help inside the product", level=1)
    bullets(
        doc,
        [
            "**About** — product description and support contacts",
            "**Settings** — privacy, export, offline notes",
            "Formula dialog **Reference / Applicability / Limitations** — per calculation",
            "Module banners on ADIME screens — assessment focus and red flags for linked conditions",
        ],
    )
    para(
        doc,
        "For deployment, environment variables, and known technical gaps before production go-live, use **OWNER_STATUS_REPORT.md** and the project **README.md**.",
    )

    footer = doc.add_paragraph()
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = footer.add_run(
        "NutriCare · Nutrition care platform for Malawi · Clinical decision support only"
    )
    run.italic = True
    run.font.size = Pt(10)
    run.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    doc.save(OUT)
    print(OUT)


if __name__ == "__main__":
    main()
