"""Build NutriCare edits brief response as a Word document."""

from __future__ import annotations

from datetime import date
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUT = Path(__file__).resolve().parents[1] / "NutriCare_Edits_Implementation_Response.docx"


def set_run_font(run, size=11, bold=False, color=None):
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Calibri")
    run.font.size = Pt(size)
    run.bold = bold
    if color:
        run.font.color.rgb = RGBColor(*color)


def add_heading_custom(doc, text, level=1):
    p = doc.add_heading(text, level=level)
    size = 16 if level == 1 else 13 if level == 2 else 12
    color = (15, 76, 58) if level <= 2 else (30, 30, 30)
    for run in p.runs:
        set_run_font(run, size=size, bold=True, color=color)
    return p


def add_para(doc, text, *, bold=False, italic=False, size=11, space_after=8):
    p = doc.add_paragraph()
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold)
    run.italic = italic
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(0)
    return p


def add_bullets(doc, items):
    for item in items:
        p = doc.add_paragraph(item, style="List Bullet")
        for run in p.runs:
            set_run_font(run, size=11)


def status_line(doc, status, detail):
    p = doc.add_paragraph()
    if "Done" in status or status.startswith("Adapted"):
        color = (15, 76, 58)
    elif "Partial" in status or "Mostly" in status:
        color = (160, 100, 0)
    else:
        color = (20, 20, 20)
    r1 = p.add_run(f"Status: {status}. ")
    set_run_font(r1, bold=True, size=11, color=color)
    r2 = p.add_run(detail)
    set_run_font(r2, size=11)
    p.paragraph_format.space_after = Pt(8)
    return p


def add_table(doc, headers, rows):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    hdr = table.rows[0].cells
    for i, h in enumerate(headers):
        hdr[i].text = h
        for p in hdr[i].paragraphs:
            for run in p.runs:
                set_run_font(run, bold=True, size=10, color=(255, 255, 255))
        tc = hdr[i]._tc
        tcPr = tc.get_or_add_tcPr()
        shd = OxmlElement("w:shd")
        shd.set(qn("w:fill"), "0F4C3A")
        shd.set(qn("w:val"), "clear")
        tcPr.append(shd)
    for r_i, row in enumerate(rows):
        cells = table.rows[r_i + 1].cells
        for c_i, val in enumerate(row):
            cells[c_i].text = val
            for p in cells[c_i].paragraphs:
                for run in p.runs:
                    set_run_font(run, size=10)
    doc.add_paragraph()
    return table


def main():
    doc = Document()
    for section in doc.sections:
        section.top_margin = Cm(2.0)
        section.bottom_margin = Cm(2.0)
        section.left_margin = Cm(2.2)
        section.right_margin = Cm(2.2)

    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = title.add_run("NutriCare")
    set_run_font(r, size=26, bold=True, color=(15, 76, 58))

    subtitle = doc.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = subtitle.add_run("Response to Developer Corrections and Implementation Brief")
    set_run_font(r, size=14, bold=True)

    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = meta.add_run(
        f"Prepared from NutriCare_edits.pdf · {date.today().strftime('%d %B %Y')}\n"
        "Purpose: Explain how each numbered point in the edits brief has been addressed, "
        "and raise a clarification question about the missing Section 4."
    )
    set_run_font(r, size=10)
    r.italic = True

    doc.add_paragraph()

    add_heading_custom(doc, "1. Executive summary", 1)
    add_para(
        doc,
        "This document maps every numbered section in the owner edits brief "
        "(NutriCare | Developer corrections and implementation brief) to the work "
        "delivered in the NutriCare application. Overall, the required product chapters "
        "are covered. Remaining items are mostly UX depth (for example ADIME draft/View "
        "parity on Diagnosis–Evaluation) and optional reference extras—not missing core modules.",
    )

    add_table(
        doc,
        ["Brief section", "Title", "Implementation status"],
        [
            ["1", "Existing application corrections", "Done"],
            ["2", "ADIME clinical workflow (Nutrium-style)", "Mostly done (soft UX gaps)"],
            ["3", "24-hour recall and adequacy", "Done"],
            ["4", "(Missing from brief — see Section 2 below)", "Not specified in source PDF"],
            ["5", "Personalised meal planner (EatLove / MFCT)", "Done"],
            ["6", "Paediatric formulas on Formulas tab", "Done"],
            ["7", "NGO intelligence & donor reporting", "Done (incl. scheduled reports)"],
            ["8", "Reference platforms (adapt, do not copy)", "Adapted into features"],
        ],
    )

    add_heading_custom(doc, "2. Clarification request: Why is there no Section 4?", 1)
    add_para(
        doc,
        "In the shared edits document, numbering jumps from Section 3 (24-hour recall / "
        "dietary adequacy) straight to Section 5 (meal planner). There is no Section 4 "
        "heading, requirement list, or acceptance criteria in the PDF we worked from.",
    )
    add_para(doc, "Please confirm one of the following:")
    add_bullets(
        doc,
        [
            "Section 4 was intentionally omitted / renumbered (for example a later draft removed an item and left the gap).",
            "Section 4 exists in another version of the brief that was not shared—if so, please send that page or the intended requirements so we can implement them.",
            "Section 4 was meant to cover a specific topic (for example calendar/appointments, offline field capture, production readiness, or another module) and the heading was accidentally dropped.",
        ],
    )
    add_para(
        doc,
        "Note: The repository file OWNER_STATUS_REPORT.md also contains a “Section 4” "
        "about production gaps (API auth, hosting, email, uploads). That is an internal "
        "status report section, not part of the edits brief. It should not be confused "
        "with a missing product requirement in NutriCare_edits.pdf.",
        italic=True,
    )

    add_heading_custom(doc, "3. How each brief point was addressed", 1)

    add_heading_custom(doc, "3.1 Section 1 — Existing application corrections", 2)
    status_line(doc, "Done", "All listed corrections were implemented in the live app.")
    add_para(doc, "What the brief asked for", bold=True)
    add_bullets(
        doc,
        [
            "Make the Malawian Food Composition Table (MFCT / MAFOODS) the default operational food source.",
            "Patient education should show condition-relevant clinical content, not sports-only material.",
            "Patient records must create, save, edit, reopen and update reliably.",
            "Change the WhatsApp support number to 0992587360.",
            "Repair the meal planner so it uses MFCT.",
            "Remove the Composition Practice / Food composition practice tab from Learning and Practice because it had no useful function.",
        ],
    )
    add_para(doc, "How it was addressed", bold=True)
    add_bullets(
        doc,
        [
            "FoodPicker defaults to prefer MFCT/MAFOODS and is used across meal plans, recipes and dietary assessment—not only the meal planner.",
            "Condition-filtered clinical education content was seeded and surfaced on the patient record (ConditionEducationPanel + clinical education seeds).",
            "Patient create and full edit/reopen flows were restored (RegisterPatientDialog and EditPatientDialog) with persistent API updates.",
            "Default support WhatsApp set to 0992587360 in app settings and shown on payments/about surfaces.",
            "Meal-plan generation scores and prefers MAFOODS provenance; non-MFCT use is flagged.",
            "Food composition practice was removed from Learning navigation; the old route redirects away so the dead practice tab is gone.",
        ],
    )

    add_heading_custom(doc, "3.2 Section 2 — ADIME workflow (Nutrium-style)", 2)
    status_line(
        doc,
        "Mostly done",
        "The full A–D–I–M–E clinical loop works; remaining gaps are UX consistency, not missing clinical steps.",
    )
    add_para(doc, "What the brief asked for", bold=True)
    add_bullets(
        doc,
        [
            "Patient profile with unique ID, demographics and clinical information.",
            "Consultation fields: date, reason, medical history, medications, allergies, diagnosis, symptoms.",
            "Anthropometry with dated history.",
            "Dietary information (24h recall, usual intake, preferences, restrictions, feeding difficulties).",
            "Clear Save / Edit / View behaviour, including draft and completed assessment states.",
            "Follow-up visits on the same patient without erasing earlier assessments.",
            "Full Assessment, Diagnosis (PES), Intervention, Monitoring and Evaluation panels, with ownership/review where relevant.",
        ],
    )
    add_para(doc, "How it was addressed", bold=True)
    add_bullets(
        doc,
        [
            "Patient MRN/unique ID plus demographics and clinical fields on registration and edit.",
            "AssessmentPanel captures consultation context, anthropometry, and dietary summary fields; history is dated and revisit-safe.",
            "DiagnosisPanel builds PES statements linked to assessment evidence.",
            "InterventionPanel covers goals, prescription, education, meal-plan linkage, responsible person and review date.",
            "MonitoringPanel records follow-up measures and compares change from baseline (weight, BMI, MUAC, adequacy, etc.).",
            "EvaluationPanel scores intervention goal outcomes and overall progress.",
            "Timeline/history keeps prior visits; new assessments append rather than overwrite.",
        ],
    )
    add_para(doc, "What still remains (why “mostly done”)", bold=True)
    add_bullets(
        doc,
        [
            "Assessment has the strongest draft + completed + Edit + read-only View pattern.",
            "Diagnosis, Intervention, Monitoring and Evaluation currently emphasise Save/Edit; they do not yet fully mirror Assessment’s draft status and dedicated View mode.",
            "Monitoring is strongest on anthropometric baseline comparison; Evaluation is strongest on goal outcomes—intentional ADIME split, but Evaluation could still gain richer baseline anthropometry comparison if desired.",
            "A full Nutrium-style calendar/week view was not required as a hard deliverable; appointments exist without a marketing-style calendar UI.",
        ],
    )

    add_heading_custom(doc, "3.3 Section 3 — 24-hour recall and nutrient adequacy", 2)
    status_line(
        doc,
        "Done",
        "Dietary assessment supports recall entry, MFCT scaling, adequacy and safety wording.",
    )
    add_para(doc, "What the brief asked for", bold=True)
    add_bullets(
        doc,
        [
            "Enter foods/drinks with meal time, preparation, amount and portion size.",
            "Convert household measures to grams/ml using documented portions.",
            "Apply MFCT nutrient values (per 100 g scaling).",
            "Show totals for energy, protein, carbohydrate, fat and fluid—per meal and for the full day.",
            "Compare intake with prescribed/estimated requirements (% adequacy).",
            "Keep fluid separate from food moisture; allow a selectable fluid method/target.",
            "Preserve original and corrected recall versions; edit without losing history.",
            "Clinical safety copy: decision support, not automatic diagnosis.",
        ],
    )
    add_para(doc, "How it was addressed", bold=True)
    add_bullets(
        doc,
        [
            "DietaryAssessmentPanel supports structured recall lines with portions and MFCT-backed nutrient math.",
            "Per-meal and full-day totals plus adequacy rows versus targets.",
            "Fluid handled separately from moisture; fluid target method is selectable.",
            "Original vs corrected recall versions are retained in schema/UI.",
            "Safety copy states that results support professional judgement and are not automatic clinical diagnosis.",
        ],
    )

    add_heading_custom(doc, "3.4 Section 4 — Missing from the brief", 2)
    status_line(
        doc,
        "Not defined in NutriCare_edits.pdf",
        "No requirements were available to implement. See Section 2 of this document for the clarification ask.",
    )

    add_heading_custom(doc, "3.5 Section 5 — Personalised meal planner (EatLove + MFCT)", 2)
    status_line(
        doc,
        "Done",
        "MFCT-first personalised plans with allergy hard-blocks, swaps, approve/share and missing-food flags.",
    )
    add_para(doc, "What the brief asked for", bold=True)
    add_bullets(
        doc,
        [
            "Personalise from nutrition prescription/goals, conditions/restrictions, allergies, preferences/culture/dislikes, affordability/season/available foods, and life stage.",
            "Generate practical daily/weekly plans (breakfast, lunch, supper, snacks) using Malawian foods.",
            "Show ingredients, portions, preparation notes and nutrient totals; compare with targets.",
            "Allow replace meal/ingredient with recalculation; never recommend allergens.",
            "Edit/approve before share; prefer MFCT; flag missing non-MFCT foods for authorised addition.",
            "Do not invent foreign-database plans when an MFCT entry exists.",
        ],
    )
    add_para(doc, "How it was addressed", bold=True)
    add_bullets(
        doc,
        [
            "generateMalawiMealPlan personalises from prescription, conditions, allergies, preferences/dislikes, availability, seasonality, cooking skill and life stage.",
            "Daily/weekly B/L/supper/snack structure with portions, prep cues, per-meal and day nutrients vs targets.",
            "Energy-aware swaps and recalc; allergens blocked on generate, manual add and swap paths.",
            "Workflow: draft → pending review → approve → share (patient required before share).",
            "Non-MFCT foods flagged with authorised MFCT addition / labelled-alternative messaging; paediatric/child plans steered away from the general generator.",
        ],
    )
    add_para(
        doc,
        "Optional reference item not modelled: EatLove “food waste” as a first-class factor. Preferences, allergens, cooking skill, swaps and grocery/shopping support cover the practical personalisation ask.",
        italic=True,
    )

    add_heading_custom(doc, "3.6 Section 6 — Formulas to add (paediatric)", 2)
    status_line(
        doc,
        "Done",
        "All listed paediatric protein and energy formulas are on the Formulas tab with auditability.",
    )
    add_para(doc, "What the brief asked for", bold=True)
    add_bullets(
        doc,
        [
            "6.1 IOM 2005 healthy-child protein (g/kg by age band).",
            "6.2 ASPEN sick-child protein with clinician-selected dose for ages 2–13 (no silent mid-range pick).",
            "6.3 Stress-factor TEE for hospitalised/metabolically stressed children (REE × stress).",
            "6.4 Activity-factor TEE for healthy children (REE × activity).",
            "6.5 Schofield 1985 paediatric REE equations.",
            "6.6 WHO 1985 paediatric REE equations.",
            "6.7 Rules: keep REE separate from TEE; do not auto-combine activity and stress; require clinical stress selection; allow override with reason; store equation, year, age band, sex, weight, height, factor and timestamp.",
        ],
    )
    add_para(doc, "How it was addressed", bold=True)
    add_bullets(
        doc,
        [
            "IOM and ASPEN protein calculators with clear units, age bands and source labels.",
            "Separate stress-TEE and activity-TEE calculators (no automatic multiply-both).",
            "Schofield 1985 and WHO 1985 paediatric REE entries kept distinct from TEE.",
            "Override + reason supported; “Save calculation for audit” persists equation metadata to formula_calculations.",
        ],
    )

    add_heading_custom(doc, "3.7 Section 7 — NutriCare Intelligence & donor reporting (NGO)", 2)
    status_line(
        doc,
        "Done",
        "Programme Performance Dashboard, automatic report builder (PDF/Excel), and CommCare-style scheduled reports are live.",
    )
    add_para(doc, "Priority 1 — Programme Performance Dashboard (NutriDash-inspired)", bold=True)
    add_bullets(
        doc,
        [
            "Brief: total beneficiaries, children screened, malnutrition cases, interventions, follow-ups completed/overdue, target achievement.",
            "Delivered under Programme intelligence (/intelligence): KPI cards and charts derived from clinical records, with programme/facility/district filters and programme targets.",
        ],
    )
    add_para(doc, "Priority 2 — Automatic NGO report generation (CommCare-inspired)", bold=True)
    add_bullets(
        doc,
        [
            "Brief: select programme, period, district/facility and report type; generate beneficiaries, nutrition indicators, activities, targets vs actuals, charts/tables, challenges/recommendations; export PDF and Excel.",
            "Delivered as Automatic report builder (/intelligence/reports) with programme_performance, screening_nutrition, activities_followup and full donor_pack types; print-to-PDF and SpreadsheetML Excel export.",
        ],
    )
    add_para(doc, "Extension completed after the gap audit", bold=True)
    add_bullets(
        doc,
        [
            "Scheduled programme reports: create weekly/monthly schedules, pause/resume/delete, Run now, store last snapshot, email Excel via Resend when configured.",
            "Cron endpoint GET /api/cron/scheduled-programme-reports with Authorization: Bearer CRON_SECRET for due runs.",
        ],
    )

    add_heading_custom(doc, "3.8 Section 8 — Reference platforms (adapt ideas, do not copy)", 2)
    status_line(
        doc,
        "Adapted",
        "Reference sites informed existing features; NutriCare did not copy branding, proprietary content or code.",
    )
    add_table(
        doc,
        ["Reference", "Idea adapted into NutriCare", "Notes"],
        [
            [
                "Nutrium",
                "Patient profiles, ADIME assessments, dietary analysis, meal plans, recipes, progress, appointments",
                "Full calendar/week marketing UI not cloned",
            ],
            [
                "EatLove / EatLove PRO",
                "Personalised plans from goals, conditions, prefs, allergens, cooking skill; swaps; grocery support",
                "Food-waste factor not modelled as its own dimension",
            ],
            [
                "MAFOODS / LUANAR / FAO",
                "MFCT as default clinical food library and meal-plan source",
                "Authorised digital use; local recipe bulk pack optional",
            ],
            [
                "UNICEF NutriDash",
                "Programme KPI dashboard and trends",
                "Adapted for clinic/programme caseload data",
            ],
            [
                "DHIS2 Nutrition Toolkit",
                "Disaggregated analysis (e.g. district/facility/sex/age patterns where available)",
                "Not a DHIS2 integration; indicator-style disaggregation",
            ],
            [
                "CommCare",
                "Report builder, Excel export, scheduled reports",
                "Live external data feeds not required for v1",
            ],
        ],
    )

    add_heading_custom(doc, "4. Remaining soft spots (not skipped chapters)", 1)
    add_bullets(
        doc,
        [
            "ADIME draft/View parity on Diagnosis, Intervention, Monitoring and Evaluation.",
            "Richer Evaluation comparison against anthropometric baseline (Monitoring already does this well).",
            "Optional Nutrium-style calendar week view.",
            "Optional EatLove food-waste modelling.",
            "Optional dedicated bulk import of a MAFOODS local recipe catalogue (recipe calculator + MFCT foods already exist).",
        ],
    )
    add_para(
        doc,
        "None of the above is a missing numbered section of the edits brief. They are polish / optional depth after the required chapters.",
        italic=True,
    )

    add_heading_custom(doc, "5. Owner action requested", 1)
    add_para(
        doc,
        "Please advise on Section 4 of NutriCare_edits.pdf: was it omitted on purpose, "
        "renumbered, or is there content we never received? Once clarified, any missing "
        "requirements can be scoped and implemented.",
    )
    add_para(
        doc,
        "All other numbered sections (1–3 and 5–8) have been addressed as described above.",
    )

    doc.add_paragraph()
    footer = doc.add_paragraph()
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = footer.add_run("— End of response —\nNutriCare development team")
    set_run_font(r, size=10, color=(100, 100, 100))
    r.italic = True

    doc.save(OUT)
    print(OUT)
    print(OUT.stat().st_size)


if __name__ == "__main__":
    main()
