import Link from "next/link";

type Guide = { title: string; href: string; steps: string[] };

const GUIDES: Guide[] = [
  { title: "Before you start: how OfficialCare handles patient information", href: "/home", steps: [
    "OfficialCare keeps no patient records. Nothing you type about a patient is saved to the database, the browser or the device.",
    "Calculations happen on your own screen. Press Reset to clear a screen, and remember that leaving the page, signing out or the idle lock also clears it.",
    "To keep a result, print it or copy the summary into your facility’s own record.",
  ] },
  { title: "Assess an adult", href: "/assessment/adult", steps: [
    "Enter age, sex, weight and height. Add usual weight, MUAC or a condition if you have them.",
    "Choose the energy and protein methods you use. Factors are never applied automatically: choose one and give a reason for any override.",
    "Read the results with their calculation steps and references, then print or copy the summary.",
  ] },
  { title: "Assess a child", href: "/assessment/child", steps: [
    "Enter date of birth (or age in months), sex, weight, height and MUAC, and oedema if present.",
    "MUAC is classified with the Malawi CMAM 2016 cut-offs. Growth z-scores are paused until WHO permission is confirmed.",
    "For severe acute malnutrition, choose the phase, feeding frequency and product to see the feeding plan.",
  ] },
  { title: "Child formulas", href: "/child-formulas", steps: [
    "Enter sex, age and weight (and height for Schofield).",
    "Protein (IOM 2005, ASPEN) and resting energy are calculated. Choose a condition and a factor within its range to see total energy.",
  ] },
  { title: "Interpret a laboratory result", href: "/labs", steps: [
    "Pick the test and type the result, the unit and the reference range exactly as printed on the laboratory report.",
    "Add age, sex, pregnancy, clinical context and CRP if you have them: they change the cautions shown.",
    "Press Show interpretation. A PES suggestion appears only when the result is outside the range and you tick at least one supporting finding.",
  ] },
  { title: "Check a medicine for drug–nutrient interactions", href: "/labs?tab=drugs", steps: [
    "Search by generic name, drug class or nutrient.",
    "Open an entry to see the mechanism, questions to ask, care points and when to refer. Never stop a food or medicine from this list alone.",
  ] },
  { title: "Use the Knowledge hub", href: "/knowledge-hub", steps: [
    "Search across education topics, calculators, laboratory tests and medicines.",
    "Open a calculator, press Fill the worked example to see how it works, then enter your own values. Every result shows its steps, limits and references.",
  ] },
  { title: "Foods, 24-hour recall and meal plans", href: "/foods", steps: [
    "Search the Malawian Food Composition Table 2019 by local or English name and open a food to see nutrients for any portion.",
    "In 24-hour recall, add each food and amount to see the day’s totals.",
    "In Meal plan, enter energy and protein targets and preferences, make a plan, swap meals with Another option, then print it.",
  ] },
  { title: "Share education with a patient", href: "/education", steps: [
    "Search a topic or diagnosis, or browse the diagnosis library by category.",
    "Go through the key messages, foods and warning signs, and use the teach-back questions.",
    "Press Print handout to give the person a copy.",
  ] },
];

/** Written step-by-step guides (shared by the Learning Centre page and the preview build). */
export function LearnGuides() {
  return (
    <div className="space-y-3">
      {GUIDES.map((g, i) => (
        <details key={g.title} open={i === 0} className="rounded-lg border border-line bg-white p-4 shadow-e1">
          <summary className="cursor-pointer font-semibold">{g.title}</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{g.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <Link href={g.href} className="mt-2 inline-block text-sm font-medium text-brand-800 underline">Open this page</Link>
        </details>
      ))}
      <p className="text-xs text-ink-2">Video tutorials for this version will be added once the app is hosted.</p>
    </div>
  );
}
