/**
 * Plain-text summary for printing or pasting into the facility's own record.
 * Built on the device; OfficialCare does not keep it. Adapted from the
 * original app's report (reportLines), without the patient-record fields.
 */
import type { AdultAssessment, AdultInput } from "@/oc/lib/clinical/adult/engine";

export const RESULT_SECTIONS: { title: string; ids: string[] }[] = [
  { title: "Daily nutrition requirements", ids: ["energy", "protein", "cho", "fat", "fluid", "electrolytes"] },
  { title: "Anthropometric results", ids: ["weight", "bmi", "gwg", "ibw", "ubw", "wtchange", "cachexia", "waist", "muac", "estheight", "estweight"] },
  { title: "Nitrogen and fluid balance", ids: ["npen", "urinary_n", "fluid_balance"] },
  { title: "Reference intakes", ids: ["dri"] },
];

export const NOTICE =
  "Calculated values are clinical decision-support outputs, not prescriptions. Review against current institutional protocols, laboratory results and clinical judgement. Insulin dosing, electrolyte replacement and parenteral/enteral regimens are not calculated.";

export function summaryLines(inp: AdultInput, assessmentDate: string, R: AdultAssessment, pes: string): string[] {
  const L = [
    "# OfficialCare adult nutrition assessment",
    "Not saved by OfficialCare. Keep this in your facility's own record if needed.",
    `Assessment date: ${assessmentDate || "-"}`,
    `Age ${inp.ageYears != null ? Number(inp.ageYears).toFixed(1) : "-"} years, sex ${inp.sex || "-"}, height ${inp.heightCm ?? "-"} cm, weight ${inp.weightKg ?? "-"} kg`,
    `Engine ${R.engineVersion}`,
    "",
  ];
  for (const s of RESULT_SECTIONS.slice(0, 3)) {
    const cs = R.cards.filter((c) => s.ids.includes(c.id) && c.status !== "needs_input");
    if (!cs.length) continue;
    L.push(`# ${s.title}`);
    for (const c of cs) {
      L.push(`${c.title}: ${c.value || "-"}`);
      for (const f of c.flags) L.push(`   ! ${f}`);
    }
    L.push("");
  }
  const T = R.targets;
  if (T.energy || T.protein) L.push("# Energy and protein targets", `Energy ${T.energy?.value ?? "-"} kcal/day, protein ${T.protein?.value ?? "-"} g/day`, "");
  if (R.diagnoses.length) {
    L.push("# Nutrition diagnosis suggestions (for professional review)");
    for (const d of R.diagnoses) L.push(d.pes);
    L.push("");
  }
  if (pes.trim()) L.push("# Clinician PES statement(s)", ...pes.split("\n"), "");
  L.push("# Calculation details");
  for (const c of R.cards.filter((x) => x.status !== "needs_input" && x.id !== "dri")) {
    L.push(c.title);
    if (c.formula) L.push(`  Formula: ${c.formula}`);
    for (const s of c.steps) L.push(`  ${s}`);
    L.push(`  Reference: ${c.reference}`);
  }
  L.push("", "# Notice", NOTICE);
  return L;
}
