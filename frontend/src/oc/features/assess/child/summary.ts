/**
 * Plain-text summary of a child assessment for printing or pasting into the
 * facility's own record. Built on the device; OfficialCare does not keep it.
 */
import { DAYS_PER_MONTH } from "@/oc/lib/clinical/growth/dates";
import type { ChildAge, ChildFormState } from "./form-state";

export interface Block {
  id: string;
  title: string;
  value: string;
  status: "ok" | "attention" | "risk" | "info" | "needs";
  lines: string[];
  formula?: string;
  refs?: string[];
}

export const CHILD_NOTICE =
  "Calculated values are clinical decision-support outputs, not prescriptions. Review against the Malawi CMAM Guidelines, your unit protocol and clinical judgement. Fluid values are maintenance estimates only, not a fluid prescription.";

export function ageText(age: ChildAge): string {
  if (age.days == null) return "";
  const m = age.days / DAYS_PER_MONTH;
  if (m < 1) return `${age.days} days`;
  if (m < 24) return `${Math.floor(m)} months${age.source === "months" ? " (as typed)" : ""}`;
  const y = Math.floor(age.days / 365.25);
  return `${y} years ${Math.floor(m - y * 12)} months${age.source === "months" ? " (as typed)" : ""}`;
}

export function childSummaryLines(s: ChildFormState, age: ChildAge, blocks: Block[], flags: string[]): string[] {
  const L = [
    "# OfficialCare child nutrition assessment",
    "Not saved by OfficialCare. Keep this in your facility's own record if needed.",
    `Assessment date: ${s.assessmentDate || "-"}`,
    `Age ${ageText(age) || "-"}, sex ${s.sex || "-"}, weight ${s.weightKg || "-"} kg, length/height ${s.heightCm || "-"} cm, MUAC ${s.muacCm || "-"} cm, oedema ${s.oedema || "not checked"}`,
    "",
  ];
  for (const f of flags) L.push(`Note: ${f}`);
  for (const b of blocks) {
    if (b.status === "needs") continue;
    L.push(`# ${b.title}${b.value ? `: ${b.value}` : ""}`);
    for (const x of b.lines) L.push(`- ${x}`);
    if (b.refs?.length) L.push(`References: ${b.refs.join("; ")}`);
    L.push("");
  }
  if (s.pes.trim()) L.push("# PES statement", s.pes.trim(), "");
  L.push(CHILD_NOTICE);
  return L;
}
