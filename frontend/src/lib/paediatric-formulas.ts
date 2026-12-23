import type { FormulaDefinition, FormulaDetail, FormulaInputs } from "@/lib/formulas";

const CHOOSE = "__choose__";

const SEX = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

const round1 = (value: number) => Math.round(value * 10) / 10;

function num(value: number | string) {
  return typeof value === "number" ? value : Number(value);
}

function requireChoice(value: number | string, label: string) {
  const raw = String(value ?? "");
  if (!raw || raw === CHOOSE) {
    throw new Error(`Select and document ${label} before calculating.`);
  }
  return raw;
}

function paediatricAgeBandYears(ageYears: number) {
  if (!(ageYears >= 0) || ageYears > 18) {
    throw new Error("Age must be from 0 up to 18 years for these paediatric equations.");
  }
  if (ageYears < 3) return "0–3 years";
  if (ageYears < 10) return "3–10 years";
  return "10–18 years";
}

/** Schofield (1985) paediatric REE — height in cm as on the supplied slide. */
export function schofieldPaediatricRee(
  sex: string,
  ageYears: number,
  weightKg: number,
  heightCm: number,
) {
  const band = paediatricAgeBandYears(ageYears);
  const male = sex === "male";
  if (band === "0–3 years") {
    return male
      ? 0.17 * weightKg + 15.17 * heightCm - 617.6
      : 16.25 * weightKg + 10.232 * heightCm - 413.5;
  }
  if (band === "3–10 years") {
    return male
      ? 19.6 * weightKg + 1.303 * heightCm + 414.9
      : 16.97 * weightKg + 1.618 * heightCm + 371.2;
  }
  return male
    ? 16.25 * weightKg + 1.372 * heightCm + 515.5
    : 8.365 * weightKg + 4.65 * heightCm + 200;
}

/** WHO (1985) paediatric REE — weight-based equations from the slide. */
export function whoPaediatricRee(sex: string, ageYears: number, weightKg: number) {
  const band = paediatricAgeBandYears(ageYears);
  const male = sex === "male";
  if (band === "0–3 years") {
    return male ? 60.9 * weightKg - 54 : 61 * weightKg - 51;
  }
  if (band === "3–10 years") {
    return male ? 22.7 * weightKg + 495 : 22.5 * weightKg + 499;
  }
  return male ? 17.5 * weightKg + 651 : 12.2 * weightKg + 746;
}

function reeAuditDetails(
  inputs: FormulaInputs,
  total: number,
  equationLabel: string,
  year: string,
): FormulaDetail[] {
  const age = num(inputs.age);
  return [
    { label: "Equation", value: equationLabel },
    { label: "Reference year", value: year },
    { label: "Age band", value: paediatricAgeBandYears(age) },
    { label: "Sex", value: String(inputs.sex) },
    { label: "Weight", value: `${num(inputs.weight)} kg` },
    ...(inputs.height != null && inputs.height !== ""
      ? [{ label: "Height", value: `${num(inputs.height)} cm` }]
      : []),
    { label: "Calculated REE / BMR", value: `${round1(total)} kcal/day` },
    {
      label: "Note",
      value:
        "REE/BMR only. Do not treat this as TEE. Apply activity or stress in a separate calculator if clinically indicated.",
    },
  ];
}

const IOM_CHILD_PROTEIN = [
  { value: "1_6mo", label: "1–6 months · 1.52 g/kg/day", rate: 1.52 },
  { value: "6_12mo", label: "6–12 months · 1.5 g/kg/day", rate: 1.5 },
  { value: "1_3y", label: "1–3 years · 1.1 g/kg/day", rate: 1.1 },
  { value: "4_13y", label: "4–13 years · 0.95 g/kg/day", rate: 0.95 },
  { value: "14_18y", label: "14–18 years · 0.85 g/kg/day", rate: 0.85 },
] as const;

const ASPEN_AGE = [
  { value: CHOOSE, label: "Select age band…" },
  { value: "0_2", label: "0–2 years · 3.0 g/kg/day (fixed)" },
  {
    value: "2_13",
    label: "2–13 years · choose dose 1.5–2.0 g/kg/day below",
  },
  { value: "13_18", label: "13–18 years · 1.5 g/kg/day (fixed)" },
] as const;

const ASPEN_DOSE_2_13 = [
  { value: CHOOSE, label: "Select and document dose (required)…" },
  { value: "1.5", label: "1.5 g/kg/day" },
  { value: "1.6", label: "1.6 g/kg/day" },
  { value: "1.7", label: "1.7 g/kg/day" },
  { value: "1.8", label: "1.8 g/kg/day" },
  { value: "1.9", label: "1.9 g/kg/day" },
  { value: "2.0", label: "2.0 g/kg/day" },
] as const;

/** Discrete clinician-selected stress factors (ranges from the slide). */
const STRESS_FACTOR_OPTIONS = [
  { value: CHOOSE, label: "Select metabolic condition and factor…" },
  { value: "starvation:0.7", label: "Starvation · 0.7" },
  { value: "starvation:0.75", label: "Starvation · 0.75" },
  { value: "starvation:0.8", label: "Starvation · 0.8" },
  { value: "starvation:0.85", label: "Starvation · 0.85" },
  { value: "surgery:1.05", label: "Surgery · 1.05" },
  { value: "surgery:1.2", label: "Surgery · 1.2" },
  { value: "surgery:1.35", label: "Surgery · 1.35" },
  { value: "surgery:1.5", label: "Surgery · 1.5" },
  { value: "infection:1.2", label: "Infection / sepsis · 1.2" },
  { value: "infection:1.4", label: "Infection / sepsis · 1.4" },
  { value: "infection:1.6", label: "Infection / sepsis · 1.6" },
  { value: "closed_head_injury:1.3", label: "Closed head injury · 1.3" },
  { value: "trauma:1.1", label: "Trauma · 1.1" },
  { value: "trauma:1.3", label: "Trauma · 1.3" },
  { value: "trauma:1.5", label: "Trauma · 1.5" },
  { value: "trauma:1.8", label: "Trauma · 1.8" },
  { value: "burn:1.5", label: "Burn · 1.5" },
  { value: "burn:2.0", label: "Burn · 2.0" },
  { value: "burn:2.5", label: "Burn · 2.5" },
  { value: "growth_failure:1.5", label: "Growth failure · 1.5" },
  { value: "growth_failure:1.75", label: "Growth failure · 1.75" },
  { value: "growth_failure:2.0", label: "Growth failure · 2.0" },
] as const;

const ACTIVITY_FACTOR_OPTIONS = [
  { value: CHOOSE, label: "Select activity level and factor…" },
  { value: "bed:1.0", label: "Confined to bed · 1.0" },
  { value: "bed:1.05", label: "Confined to bed · 1.05" },
  { value: "bed:1.1", label: "Confined to bed · 1.1" },
  { value: "light:1.3", label: "Light activity · 1.3" },
  { value: "light:1.4", label: "Light activity · 1.4" },
  { value: "light:1.5", label: "Light activity · 1.5" },
  { value: "moderate:1.5", label: "Moderate activity · 1.5" },
  { value: "moderate:1.65", label: "Moderate activity · 1.65" },
  { value: "moderate:1.85", label: "Moderate activity · 1.85" },
  { value: "high:1.8", label: "High / vigorous · 1.8" },
  { value: "high:2.0", label: "High / vigorous · 2.0" },
  { value: "high:2.15", label: "High / vigorous · 2.15" },
] as const;

function parseFactorChoice(raw: string) {
  const [condition, factorText] = raw.split(":");
  const factor = Number(factorText);
  if (!condition || !Number.isFinite(factor)) {
    throw new Error("Select a documented factor value.");
  }
  return { condition, factor };
}

export const PAEDIATRIC_FORMULAS: FormulaDefinition[] = [
  {
    id: "iom_child_protein",
    name: "Protein requirement — healthy children (IOM 2005)",
    category: "Protein & macronutrients",
    status: "available",
    referenceYear: 2005,
    sourceLabel: "IOM DRI 2005",
    allowsOverride: true,
    equation:
      "Protein (g/day) = body weight (kg) × age-band value (g/kg/day)\n1–6 mo 1.52 · 6–12 mo 1.5 · 1–3 y 1.1 · 4–13 y 0.95 · 14–18 y 0.85",
    units: "g/day",
    inputs: [
      {
        key: "age_band",
        label: "Age band (IOM)",
        type: "select",
        options: [
          { value: CHOOSE, label: "Select age band…" },
          ...IOM_CHILD_PROTEIN.map(({ value, label }) => ({ value, label })),
        ],
      },
      {
        key: "weight",
        label: "Body weight",
        unit: "kg",
        min: 1,
        max: 120,
        step: 0.1,
      },
    ],
    compute: ({ age_band, weight }) => {
      const band = requireChoice(age_band, "an IOM age band");
      const row = IOM_CHILD_PROTEIN.find((item) => item.value === band);
      if (!row) throw new Error("Unknown IOM age band.");
      return num(weight) * row.rate;
    },
    detail: (inputs, total) => {
      const band = String(inputs.age_band);
      const row = IOM_CHILD_PROTEIN.find((item) => item.value === band);
      return [
        { label: "Equation", value: "IOM healthy-child protein" },
        { label: "Reference year", value: "2005" },
        { label: "Age band", value: row?.label ?? band },
        { label: "Rate used", value: `${row?.rate ?? "?"} g/kg/day` },
        { label: "Weight", value: `${num(inputs.weight)} kg` },
        { label: "Estimated protein", value: `${round1(total)} g/day` },
      ];
    },
    example: {
      inputs: { age_band: "4_13y", weight: 30 },
      working: "30 × 0.95",
      result: "28.5 g/day",
    },
    reference:
      "Institute of Medicine. Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein and Amino Acids. Washington, DC: National Academies Press; 2005.",
    applicability:
      "Apparently healthy children and adolescents using the IOM age-band protein values (g/kg/day).",
    limitations:
      "Illness, catch-up growth, burns and renal disease change protein needs. Not a prescription.",
    warnings: [
      "Document the age band and weight used.",
      "Do not use sick-child ASPEN doses from this calculator.",
    ],
    tests: [
      { inputs: { age_band: "4_13y", weight: 30 }, expected: 28.5 },
      { inputs: { age_band: "1_6mo", weight: 5 }, expected: 7.6 },
    ],
  },
  {
    id: "aspen_sick_child_protein",
    name: "Protein for sick children (ASPEN)",
    category: "Protein & macronutrients",
    status: "available",
    referenceYear: "ASPEN paediatric guidelines",
    sourceLabel: "ASPEN",
    allowsOverride: true,
    equation:
      "Protein (g/day) = body weight (kg) × selected dose (g/kg/day)\n0–2 y: 3.0 · 2–13 y: 1.5–2.0 (clinician selects) · 13–18 y: 1.5",
    units: "g/day",
    inputs: [
      {
        key: "age_band",
        label: "Age band (ASPEN)",
        type: "select",
        options: [...ASPEN_AGE],
      },
      {
        key: "dose",
        label: "Dose for ages 2–13 (required when that band is selected)",
        type: "select",
        options: [...ASPEN_DOSE_2_13],
      },
      {
        key: "weight",
        label: "Body weight",
        unit: "kg",
        min: 1,
        max: 120,
        step: 0.1,
      },
    ],
    compute: ({ age_band, dose, weight }) => {
      const band = requireChoice(age_band, "an ASPEN age band");
      let rate: number;
      if (band === "0_2") rate = 3;
      else if (band === "13_18") rate = 1.5;
      else if (band === "2_13") {
        const chosen = requireChoice(dose, "a dose within 1.5–2.0 g/kg/day");
        rate = num(chosen);
        if (rate < 1.5 || rate > 2) {
          throw new Error("For ages 2–13 years choose a dose between 1.5 and 2.0 g/kg/day.");
        }
      } else {
        throw new Error("Unknown ASPEN age band.");
      }
      return num(weight) * rate;
    },
    detail: (inputs, total) => {
      const band = String(inputs.age_band);
      let rateLabel = "";
      if (band === "0_2") rateLabel = "3.0 g/kg/day";
      else if (band === "13_18") rateLabel = "1.5 g/kg/day";
      else if (band === "2_13") {
        rateLabel = `${num(inputs.dose)} g/kg/day (clinician-selected)`;
      }
      return [
        { label: "Equation", value: "ASPEN sick-child protein" },
        { label: "Source", value: "ASPEN paediatric guidelines (slide values)" },
        {
          label: "Age band",
          value:
            band === "0_2"
              ? "0–2 years"
              : band === "2_13"
                ? "2–13 years"
                : band === "13_18"
                  ? "13–18 years"
                  : band,
        },
        { label: "Dose used", value: rateLabel },
        { label: "Weight", value: `${num(inputs.weight)} kg` },
        { label: "Estimated protein", value: `${round1(total)} g/day` },
      ];
    },
    example: {
      inputs: { age_band: "2_13", dose: "1.8", weight: 25 },
      working: "25 × 1.8 (clinician-selected within 1.5–2.0)",
      result: "45 g/day",
    },
    reference:
      "ASPEN paediatric critical-care / nutrition support guidance as summarised on the OfficialCare clinical slide (protein g/kg/day by age).",
    applicability:
      "Hospitalised or metabolically stressed children when the treating professional selects the ASPEN age band and, for 2–13 years, documents the dose within 1.5–2.0 g/kg/day.",
    limitations:
      "Ranges are guidance. Organ failure, dialysis and hepatic disease may require different targets.",
    warnings: [
      "For ages 2–13 years the app never picks a dose silently — you must select and document it.",
      "Do not use healthy-child IOM values for acutely sick children from this calculator.",
    ],
    tests: [
      { inputs: { age_band: "0_2", dose: CHOOSE, weight: 10 }, expected: 30 },
      { inputs: { age_band: "2_13", dose: "1.8", weight: 25 }, expected: 45 },
      { inputs: { age_band: "13_18", dose: CHOOSE, weight: 50 }, expected: 75 },
    ],
  },
  {
    id: "schofield_paediatric",
    name: "Schofield REE — children & adolescents (1985)",
    category: "Energy expenditure",
    status: "available",
    referenceYear: 1985,
    sourceLabel: "Schofield 1985",
    allowsOverride: true,
    equation:
      "0–3 y ♂ 0.17W + 15.17H − 617.6 · ♀ 16.25W + 10.232H − 413.5\n3–10 y ♂ 19.6W + 1.303H + 414.9 · ♀ 16.97W + 1.618H + 371.2\n10–18 y ♂ 16.25W + 1.372H + 515.5 · ♀ 8.365W + 4.65H + 200\n(W kg, H cm)",
    units: "kcal/day (REE)",
    inputs: [
      { key: "sex", label: "Sex", type: "select", options: SEX },
      {
        key: "age",
        label: "Age",
        unit: "years",
        min: 0,
        max: 18,
        step: 0.1,
      },
      {
        key: "weight",
        label: "Weight",
        unit: "kg",
        min: 1,
        max: 150,
        step: 0.1,
      },
      {
        key: "height",
        label: "Height",
        unit: "cm",
        min: 40,
        max: 220,
        step: 0.1,
      },
    ],
    compute: ({ sex, age, weight, height }) =>
      schofieldPaediatricRee(
        String(sex),
        num(age),
        num(weight),
        num(height),
      ),
    detail: (inputs, total) =>
      reeAuditDetails(inputs, total, "Schofield paediatric REE", "1985"),
    example: {
      inputs: { sex: "male", age: 8, weight: 25, height: 128 },
      working: "19.6×25 + 1.303×128 + 414.9",
      result: "1071.7 kcal/day REE",
    },
    reference:
      "Schofield WN. Predicting basal metabolic rate, new standards and review of previous work. Hum Nutr Clin Nutr. 1985;39(Suppl 1):5–41.",
    applicability:
      "Children and adolescents 0–18 years when measured REE is unavailable. Output is REE/BMR only.",
    limitations:
      "Not a total energy expenditure. Critical illness and obesity need clinical judgement.",
    warnings: [
      "Keep REE separate from TEE. Apply activity or stress factors only in their dedicated calculators if indicated — never auto-combine both here.",
      "Document equation, age band, sex, weight and height.",
    ],
    tests: [
      {
        inputs: { sex: "male", age: 8, weight: 25, height: 128 },
        expected: 19.6 * 25 + 1.303 * 128 + 414.9,
      },
      {
        inputs: { sex: "female", age: 1.5, weight: 10, height: 80 },
        expected: 16.25 * 10 + 10.232 * 80 - 413.5,
      },
    ],
  },
  {
    id: "who_paediatric_ree",
    name: "WHO REE — children & adolescents (1985)",
    category: "Energy expenditure",
    status: "available",
    referenceYear: 1985,
    sourceLabel: "WHO 1985",
    allowsOverride: true,
    equation:
      "0–3 y ♂ 60.9W − 54 · ♀ 61W − 51\n3–10 y ♂ 22.7W + 495 · ♀ 22.5W + 499\n10–18 y ♂ 17.5W + 651 · ♀ 12.2W + 746\n(W kg)",
    units: "kcal/day (REE)",
    inputs: [
      { key: "sex", label: "Sex", type: "select", options: SEX },
      {
        key: "age",
        label: "Age",
        unit: "years",
        min: 0,
        max: 18,
        step: 0.1,
      },
      {
        key: "weight",
        label: "Weight",
        unit: "kg",
        min: 1,
        max: 150,
        step: 0.1,
      },
    ],
    compute: ({ sex, age, weight }) =>
      whoPaediatricRee(String(sex), num(age), num(weight)),
    detail: (inputs, total) =>
      reeAuditDetails(inputs, total, "WHO paediatric REE", "1985"),
    example: {
      inputs: { sex: "male", age: 8, weight: 25 },
      working: "22.7×25 + 495",
      result: "1062.5 kcal/day REE",
    },
    reference:
      "WHO. Energy and protein requirements. Report of a Joint FAO/WHO/UNU Expert Consultation. WHO Technical Report Series 724. Geneva: WHO; 1985 (paediatric equations as on the OfficialCare clinical slide).",
    applicability:
      "Children and adolescents 0–18 years. Weight-based REE/BMR only — not TEE.",
    limitations:
      "Does not use height. Prefer measured REE when available.",
    warnings: [
      "REE is not TEE. Do not multiply by both activity and stress factors automatically.",
      "Choose Schofield or WHO explicitly and record which equation was used.",
    ],
    tests: [
      { inputs: { sex: "male", age: 8, weight: 25 }, expected: 22.7 * 25 + 495 },
      { inputs: { sex: "female", age: 1, weight: 9 }, expected: 61 * 9 - 51 },
    ],
  },
  {
    id: "paediatric_stress_tee",
    name: "Paediatric TEE — REE × stress factor",
    category: "Energy expenditure",
    status: "available",
    referenceYear: "clinical slide",
    sourceLabel: "Paediatric stress factors",
    allowsOverride: true,
    equation:
      "TEE = BMR/REE × stress factor\nStarvation 0.7–0.85 · Surgery 1.05–1.5 · Infection/sepsis 1.2–1.6 · Closed head injury 1.3 · Trauma 1.1–1.8 · Burn 1.5–2.5 · Growth failure 1.5–2.0",
    units: "kcal/day (TEE)",
    inputs: [
      {
        key: "ree",
        label: "BMR / REE from Schofield or WHO",
        unit: "kcal/day",
        min: 50,
        max: 5000,
        step: 1,
      },
      {
        key: "stress",
        label: "Metabolic condition and factor",
        type: "select",
        options: [...STRESS_FACTOR_OPTIONS],
      },
    ],
    compute: ({ ree, stress }) => {
      const chosen = requireChoice(stress, "a metabolic condition and factor");
      const { factor } = parseFactorChoice(chosen);
      return num(ree) * factor;
    },
    detail: (inputs, total) => {
      const chosen = String(inputs.stress);
      const { condition, factor } = parseFactorChoice(
        chosen === CHOOSE ? "infection:1.2" : chosen,
      );
      const label =
        STRESS_FACTOR_OPTIONS.find((option) => option.value === chosen)?.label ??
        chosen;
      return [
        { label: "Approach", value: "Stress-factor TEE (activity not applied)" },
        { label: "REE / BMR entered", value: `${num(inputs.ree)} kcal/day` },
        { label: "Condition / factor", value: label },
        { label: "Factor value", value: String(factor) },
        { label: "Condition key", value: condition },
        { label: "Calculated TEE", value: `${round1(total)} kcal/day` },
      ];
    },
    example: {
      inputs: { ree: 1000, stress: "infection:1.4" },
      working: "1000 × 1.4",
      result: "1400 kcal/day TEE",
    },
    reference:
      "Paediatric metabolic stress factors as listed on the OfficialCare clinical slide. REE should come from Schofield or WHO (or measured).",
    applicability:
      "Hospitalised or metabolically stressed children when the clinician selects a condition and documents a factor within the published range. Not applied automatically to every admission.",
    limitations:
      "Do not combine with an activity factor in the same step unless a written protocol explicitly defines combined factors.",
    warnings: [
      "Stress factors are not automatic — clinical selection is required.",
      "Do not also multiply by an activity factor in this calculator.",
      "Override the result only with a documented clinical reason.",
    ],
    tests: [
      { inputs: { ree: 1000, stress: "infection:1.4" }, expected: 1400 },
      { inputs: { ree: 800, stress: "closed_head_injury:1.3" }, expected: 1040 },
    ],
  },
  {
    id: "paediatric_activity_tee",
    name: "Paediatric TEE — REE × activity factor",
    category: "Energy expenditure",
    status: "available",
    referenceYear: "clinical slide",
    sourceLabel: "Paediatric activity factors",
    allowsOverride: true,
    equation:
      "TEE = BMR/REE × activity factor\nBed 1.0–1.1 · Light 1.3–1.5 · Moderate 1.5–1.85 · High/vigorous 1.8–2.15",
    units: "kcal/day (TEE)",
    inputs: [
      {
        key: "ree",
        label: "BMR / REE from Schofield or WHO",
        unit: "kcal/day",
        min: 50,
        max: 5000,
        step: 1,
      },
      {
        key: "activity",
        label: "Activity level and factor",
        type: "select",
        options: [...ACTIVITY_FACTOR_OPTIONS],
      },
    ],
    compute: ({ ree, activity }) => {
      const chosen = requireChoice(activity, "an activity level and factor");
      const { factor } = parseFactorChoice(chosen);
      return num(ree) * factor;
    },
    detail: (inputs, total) => {
      const chosen = String(inputs.activity);
      const { condition, factor } = parseFactorChoice(
        chosen === CHOOSE ? "light:1.3" : chosen,
      );
      const label =
        ACTIVITY_FACTOR_OPTIONS.find((option) => option.value === chosen)
          ?.label ?? chosen;
      return [
        { label: "Approach", value: "Activity-factor TEE (stress not applied)" },
        { label: "REE / BMR entered", value: `${num(inputs.ree)} kcal/day` },
        { label: "Activity / factor", value: label },
        { label: "Factor value", value: String(factor) },
        { label: "Activity key", value: condition },
        { label: "Calculated TEE", value: `${round1(total)} kcal/day` },
      ];
    },
    example: {
      inputs: { ree: 1000, activity: "moderate:1.65" },
      working: "1000 × 1.65",
      result: "1650 kcal/day TEE",
    },
    reference:
      "Paediatric activity factors as listed on the OfficialCare clinical slide for healthy or recovering children.",
    applicability:
      "When estimating TEE from REE using an activity approach for children. Separate from the stress-factor approach.",
    limitations:
      "Do not multiply REE by both activity and stress unless a protocol explicitly defines that combined method.",
    warnings: [
      "Choose either the activity approach or the stress approach — this calculator applies only activity.",
      "Examples for bed confinement include cerebral palsy, hospitalisation or paralysis when clinically appropriate.",
    ],
    tests: [
      { inputs: { ree: 1000, activity: "moderate:1.65" }, expected: 1650 },
      { inputs: { ree: 900, activity: "bed:1.1" }, expected: 990 },
    ],
  },
];
