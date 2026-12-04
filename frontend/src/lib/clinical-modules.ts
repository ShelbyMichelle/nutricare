// Clinical modules: assessment focus, safety prompts, education topics, and
// ADIME tooling hints per condition. Deliberately non-prescriptive — no nutrient
// targets, drug advice or treatment protocols are generated here.

export type ClinicalReference = {
  label: string;
  url: string;
};

/** Suggested laboratory row for assessment forms (name + unit only). */
export type SuggestedLab = {
  name: string;
  unit: string;
};

export type ClinicalModule = {
  key: string;
  name: string;
  tagline: string;
  focus: string[];
  redFlags: string[];
  education: string[];
  /** Labs the clinician may want to document for this condition. */
  suggestedLabs: SuggestedLab[];
  /** Monitoring note prompts (append into clinical_note). */
  monitoringPrompts: string[];
  references: ClinicalReference[];
};

const WHO: ClinicalReference = {
  label: "World Health Organization",
  url: "https://www.who.int/publications",
};
const NICE: ClinicalReference = {
  label: "NICE guidance",
  url: "https://www.nice.org.uk/guidance",
};
const KDIGO: ClinicalReference = {
  label: "KDIGO guidelines",
  url: "https://kdigo.org/guidelines/",
};
const ADA: ClinicalReference = {
  label: "ADA Standards of Care",
  url: "https://diabetesjournals.org/care",
};
const ASPEN: ClinicalReference = {
  label: "ASPEN clinical resources",
  url: "https://www.nutritioncare.org",
};
const ESPEN: ClinicalReference = {
  label: "ESPEN guidelines",
  url: "https://www.espen.org/guidelines-home/espen-guidelines",
};

export const CLINICAL_MODULES: ClinicalModule[] = [
  {
    key: "diabetes",
    name: "Diabetes mellitus",
    tagline: "Carbohydrate pattern, glycaemic medicines and weight history",
    focus: [
      "Carbohydrate amount, type and distribution across meals",
      "Meal timing against insulin or oral glucose-lowering medicine",
      "Weight history and recent unintended change",
      "Glucose monitoring the patient already keeps, and hypoglycaemia reports",
      "Food access, cooking method and household portion sizes",
    ],
    redFlags: [
      "Repeated or severe hypoglycaemia, or glucose readings outside the treating team's range",
      "New foot wound, visual change or unexplained weight loss",
      "Any medicine change needs review by the prescriber, not the dietitian",
    ],
    education: [
      "Understanding carbohydrate foods",
      "Reading a food label",
      "Meal timing and medicines",
      "Foot and eye care reminders",
    ],
    suggestedLabs: [
      { name: "HbA1c", unit: "%" },
      { name: "Glucose (fasting)", unit: "mmol/L" },
      { name: "Glucose (random)", unit: "mmol/L" },
      { name: "Creatinine", unit: "µmol/L" },
      { name: "Urine albumin/creatinine", unit: "mg/mmol" },
    ],
    monitoringPrompts: [
      "Hypoglycaemia episodes since last visit",
      "Home glucose pattern reviewed with patient",
      "Carb distribution adherence",
      "Foot self-care discussed",
    ],
    references: [ADA, WHO],
  },
  {
    key: "hypertension",
    name: "Hypertension",
    tagline: "Sodium sources, weight and overall dietary pattern",
    focus: [
      "Salt added at the table and in cooking, plus stock cubes and processed seasonings",
      "Intake of processed and tinned foods, and street food frequency",
      "Weight and waist circumference trend",
      "Alcohol intake where relevant",
      "Home blood pressure readings the patient records",
    ],
    redFlags: [
      "Very high readings, headache, chest pain or breathlessness: urgent clinical review",
      "Do not change blood pressure medicines or doses",
    ],
    education: [
      "Where sodium hides",
      "Seasoning with herbs and local spices",
      "Weight and blood pressure",
      "Reading the care plan",
    ],
    suggestedLabs: [
      { name: "Sodium", unit: "mmol/L" },
      { name: "Potassium", unit: "mmol/L" },
      { name: "Creatinine", unit: "µmol/L" },
      { name: "Total cholesterol", unit: "mmol/L" },
    ],
    monitoringPrompts: [
      "Home blood pressure readings reviewed",
      "Salt/seasoning change since last visit",
      "Weight and waist trend",
      "Processed food frequency",
    ],
    references: [WHO, NICE],
  },
  {
    key: "renal",
    name: "Chronic kidney disease",
    tagline: "Individualised protein, potassium, phosphate and fluid",
    focus: [
      "Stage of kidney disease and the treating team's current targets",
      "Serum potassium, phosphate, bicarbonate and albumin results",
      "Protein intake from a 24-hour recall or food frequency",
      "Fluid intake against the prescribed allowance",
      "Salt intake and blood pressure",
    ],
    redFlags: [
      "Potassium or phosphate outside the treating team's range needs same-day clinical discussion",
      "Restriction targets must come from the nephrology team; this app does not set them",
      "Never start or stop a renal supplement or binder",
    ],
    education: [
      "Protein foods in kidney care",
      "High-potassium foods to discuss with your team",
      "Fluid allowance",
      "Salt and blood pressure",
    ],
    suggestedLabs: [
      { name: "Creatinine", unit: "µmol/L" },
      { name: "eGFR", unit: "mL/min/1.73m²" },
      { name: "Potassium", unit: "mmol/L" },
      { name: "Phosphate", unit: "mmol/L" },
      { name: "Bicarbonate", unit: "mmol/L" },
      { name: "Albumin", unit: "g/L" },
      { name: "Urea", unit: "mmol/L" },
    ],
    monitoringPrompts: [
      "Fluid balance vs prescribed allowance",
      "Potassium/phosphate results discussed with team",
      "Protein intake estimate vs plan",
      "Salt intake and BP check-in",
    ],
    references: [KDIGO, WHO],
  },
  {
    key: "cardiovascular",
    name: "Cardiovascular disease",
    tagline: "Fat quality, fibre, sodium and weight",
    focus: [
      "Type of fat used for cooking and frequency of fried food",
      "Fibre from legumes, vegetables and whole staples",
      "Salt and processed food intake",
      "Weight, waist and physical activity pattern",
      "Lipid results and current medicines",
    ],
    redFlags: [
      "Chest pain at rest or on exertion needs urgent clinical review",
      "Do not advise stopping any medicine",
    ],
    education: [
      "Choosing cooking oils",
      "Fibre from local foods",
      "Salt and the heart",
      "Activity after a cardiac event",
    ],
    suggestedLabs: [
      { name: "Total cholesterol", unit: "mmol/L" },
      { name: "LDL cholesterol", unit: "mmol/L" },
      { name: "HDL cholesterol", unit: "mmol/L" },
      { name: "Triglycerides", unit: "mmol/L" },
      { name: "Glucose (fasting)", unit: "mmol/L" },
    ],
    monitoringPrompts: [
      "Cooking fat / fried food frequency",
      "Fibre-rich food intake",
      "Weight and waist trend",
      "Activity tolerance since last visit",
    ],
    references: [WHO, NICE],
  },
  {
    key: "hiv",
    name: "HIV and nutrition",
    tagline: "Energy needs, food security and adherence support",
    focus: [
      "Weight trend, appetite and any oral thrush or swallowing difficulty",
      "Food security: what the household can reliably buy or grow",
      "Medicine timing and any food requirements the prescriber gave",
      "Diarrhoea, fever or opportunistic infection in the last month",
      "Micronutrient supplement the clinic has provided",
    ],
    redFlags: [
      "Rapid weight loss, persistent diarrhoea or fever: refer to the clinical team",
      "Do not advise stopping or altering antiretroviral therapy",
      "Any supplement advice must respect the clinic protocol",
    ],
    education: [
      "Eating well with a small budget",
      "Food safety",
      "Managing a poor appetite",
      "Keeping to medicine times",
    ],
    suggestedLabs: [
      { name: "CD4 count", unit: "cells/µL" },
      { name: "Viral load", unit: "copies/mL" },
      { name: "Haemoglobin", unit: "g/dL" },
      { name: "Albumin", unit: "g/L" },
    ],
    monitoringPrompts: [
      "Weight trend and appetite",
      "Oral thrush / swallowing difficulty",
      "Food security this month",
      "ART timing with meals reviewed",
    ],
    references: [WHO],
  },
  {
    key: "liver",
    name: "Liver disease",
    tagline: "Protein tolerance, salt, and small frequent meals",
    focus: [
      "Liver diagnosis, ascites and any prescribed fluid or salt limit",
      "Meal frequency and overnight fasting pattern",
      "Protein intake and evidence of encephalopathy",
      "Weight trend interpreted alongside ascites",
      "Alcohol intake",
    ],
    redFlags: [
      "Confusion, drowsiness, vomiting blood or black stools: emergency referral",
      "Protein restriction is a clinical decision and is not set by this app",
    ],
    education: [
      "Small frequent meals",
      "Salt and swelling",
      "Protein foods and liver disease",
      "Avoiding alcohol",
    ],
    suggestedLabs: [
      { name: "ALT", unit: "U/L" },
      { name: "AST", unit: "U/L" },
      { name: "Bilirubin (total)", unit: "µmol/L" },
      { name: "Albumin", unit: "g/L" },
      { name: "INR / PT", unit: "" },
      { name: "Sodium", unit: "mmol/L" },
    ],
    monitoringPrompts: [
      "Ascites / oedema change",
      "Meal frequency and overnight fast",
      "Confusion or sleepiness (encephalopathy screen)",
      "Salt and fluid adherence",
    ],
    references: [NICE, ESPEN],
  },
  {
    key: "cancer",
    name: "Cancer care",
    tagline: "Appetite, taste change, weight and treatment side effects",
    focus: [
      "Weight trend and percentage weight change since diagnosis",
      "Appetite, taste change, nausea, mucositis and early satiety",
      "Treatment phase and expected side effects from the oncology team",
      "Food preferences and what the patient can tolerate on bad days",
      "Use of traditional remedies or supplements alongside treatment",
    ],
    redFlags: [
      "Unintentional weight loss or inability to eat for more than a day: clinical review",
      "Check every supplement against the oncology team's advice",
    ],
    education: [
      "Eating on low-appetite days",
      "High-energy snacks",
      "Managing taste change",
      "Food safety during treatment",
    ],
    suggestedLabs: [
      { name: "Haemoglobin", unit: "g/dL" },
      { name: "Albumin", unit: "g/L" },
      { name: "CRP", unit: "mg/L" },
      { name: "White cell count", unit: "×10⁹/L" },
    ],
    monitoringPrompts: [
      "% weight change since diagnosis",
      "Appetite / nausea / mucositis this week",
      "Energy-dense snack tolerance",
      "Supplements checked with oncology",
    ],
    references: [ASPEN, WHO],
  },
  {
    key: "burns",
    name: "Burns",
    tagline: "High energy and protein needs with careful monitoring",
    focus: [
      "Percentage body surface area and stage of care, as documented by the team",
      "Wound healing progress and infection signs",
      "Energy and protein intake against the treating team's target",
      "Fluid balance recorded by the ward",
      "Ability to eat: pain, positioning, oral intake",
    ],
    redFlags: [
      "Fluid resuscitation and burn formulas are medical orders, never dietetic calculations in this app",
      "Fever, spreading redness or reduced urine output: urgent review",
    ],
    education: [
      "Protein at every meal",
      "Between-meal nourishing drinks",
      "Food safety on the ward",
      "Planning for discharge",
    ],
    suggestedLabs: [
      { name: "Albumin", unit: "g/L" },
      { name: "Prealbumin / CRP", unit: "" },
      { name: "Haemoglobin", unit: "g/dL" },
      { name: "Glucose (random)", unit: "mmol/L" },
      { name: "Urea", unit: "mmol/L" },
    ],
    monitoringPrompts: [
      "Oral / enteral intake vs team target",
      "Wound healing and infection signs",
      "Protein at each meal",
      "Fluid balance note from ward",
    ],
    references: [ASPEN, WHO],
  },
  {
    key: "paediatrics",
    name: "Paediatrics",
    tagline: "Growth, feeding practice and caregiver support",
    focus: [
      "Weight, length/height and head circumference plotted on the WHO standards",
      "Feeding history: breastfeeding, complementary feeding, cup and spoon use",
      "Appetite, feeding difficulties and caregiver beliefs",
      "Illness in the last two weeks and immunisation status",
      "Household food available and who feeds the child",
    ],
    redFlags: [
      "WHO Z-scores use bundled 0–19y LMS (WFA to 10y; HCFA to 60 mo) — not a diagnosis; Fenton 2013 needs a separate LMS licence drop-in",
      "Any child with oedema, or not feeding, needs same-day clinical review",
    ],
    education: [
      "Responsive feeding",
      "Complementary feeding from 6 months",
      "Growth monitoring",
      "Hygiene and food safety",
    ],
    suggestedLabs: [
      { name: "Haemoglobin", unit: "g/dL" },
      { name: "Ferritin", unit: "µg/L" },
      { name: "Malaria smear / RDT", unit: "" },
    ],
    monitoringPrompts: [
      "Weight / length plotted on growth chart",
      "Feeding difficulties this week",
      "Illness in last 2 weeks",
      "Caregiver feeding practice review",
    ],
    references: [WHO],
  },
  {
    key: "maternal",
    name: "Maternal nutrition",
    tagline: "Pregnancy and lactation with local foods",
    focus: [
      "Gestational age, parity and antenatal care attendance",
      "Weight gain against the antenatal card, not a single measurement",
      "Iron and folate supplement use as provided by antenatal care",
      "Food intake, appetite, nausea and food taboos",
      "Breastfeeding intention and support available at home",
    ],
    redFlags: [
      "Reduced fetal movement, bleeding, severe headache or swelling: urgent antenatal referral",
      "Do not prescribe supplements; confirm what antenatal care has provided",
    ],
    education: [
      "Eating well in pregnancy",
      "Iron-rich local foods",
      "Breastfeeding the first days",
      "Foods to avoid during pregnancy",
    ],
    suggestedLabs: [
      { name: "Haemoglobin", unit: "g/dL" },
      { name: "Ferritin", unit: "µg/L" },
      { name: "Blood glucose (ANC)", unit: "mmol/L" },
    ],
    monitoringPrompts: [
      "Weight gain vs antenatal card",
      "Iron/folate supplement adherence",
      "Nausea / appetite / food taboos",
      "Breastfeeding support plan",
    ],
    references: [WHO],
  },
  {
    key: "sports",
    name: "Sports nutrition",
    tagline: "Training load, fuelling and hydration",
    focus: [
      "Training volume, schedule and competition calendar",
      "Timing of meals around sessions",
      "Carbohydrate availability across the week",
      "Fluid intake and sweat losses in the local climate",
      "Body composition goals and any history of disordered eating",
    ],
    redFlags: [
      "Rapid intentional weight cutting in a young athlete: clinical and safeguarding review",
      "Persistent fatigue, amenorrhoea or recurrent injury: medical review",
    ],
    education: [
      "Fuelling before training",
      "Recovery meals",
      "Hydration in the heat",
      "Supplements: check before you buy",
    ],
    suggestedLabs: [
      { name: "Haemoglobin", unit: "g/dL" },
      { name: "Ferritin", unit: "µg/L" },
      { name: "Vitamin D", unit: "nmol/L" },
    ],
    monitoringPrompts: [
      "Training load this week",
      "Pre/post session fuelling",
      "Hydration in heat / sweat losses",
      "Fatigue, injury or amenorrhoea screen",
    ],
    references: [ASPEN, WHO],
  },
];

export function getModule(key?: string | null) {
  if (!key) return null;
  return CLINICAL_MODULES.find((module) => module.key === key) ?? null;
}

export function getModulesForConditions(conditions?: string[] | null) {
  const keys = new Set((conditions ?? []).map((c) => c.trim()).filter(Boolean));
  if (!keys.size) return [] as ClinicalModule[];
  return CLINICAL_MODULES.filter((module) => keys.has(module.key));
}

function dedupeLabs(labs: SuggestedLab[]) {
  const seen = new Set<string>();
  const out: SuggestedLab[] = [];
  for (const lab of labs) {
    const key = lab.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(lab);
  }
  return out;
}

export function getSuggestedLabsForConditions(conditions?: string[] | null) {
  return dedupeLabs(
    getModulesForConditions(conditions).flatMap((m) => m.suggestedLabs),
  );
}

export function getEducationForConditions(conditions?: string[] | null) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const topic of getModulesForConditions(conditions).flatMap(
    (m) => m.education,
  )) {
    const key = topic.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(topic);
  }
  return out;
}

export function getMonitoringPromptsForConditions(
  conditions?: string[] | null,
) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const prompt of getModulesForConditions(conditions).flatMap(
    (m) => m.monitoringPrompts,
  )) {
    const key = prompt.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(prompt);
  }
  return out;
}

/** Append a phrase to a free-text field without duplicating it. */
export function appendPromptText(current: string, phrase: string) {
  const next = phrase.trim();
  if (!next) return current;
  const existing = current.trim();
  if (!existing) return next;
  if (existing.toLowerCase().includes(next.toLowerCase())) return existing;
  return `${existing}; ${next}`;
}
