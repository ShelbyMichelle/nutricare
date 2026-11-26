// NutriCare calculation library.
// Only equations that can be traced to a published source are available for use.
// Anything that needs reference tables we do not bundle is marked "planned" and
// never estimates a value. No formula here prescribes treatment.

import type { Tone } from "@/lib/format";

type SelectOption = { value: string; label: string };

type NumberField = {
  key: string;
  label: string;
  unit?: string;
  type?: "number";
  min?: number;
  max?: number;
  step?: number;
};

type SelectField = {
  key: string;
  label: string;
  unit?: string;
  type: "select";
  options: SelectOption[];
};

export type FormulaField = NumberField | SelectField;

export type FormulaInterpretation = {
  label: string;
  tone: Tone;
};

export type FormulaDetail = {
  label: string;
  value: string;
};

export type FormulaInputs = Record<string, number | string>;

export type FormulaDefinition = {
  id: string;
  name: string;
  category: string;
  status: "available" | "planned";
  equation: string;
  units: string;
  inputs: FormulaField[];
  compute?: (inputs: FormulaInputs) => number;
  interpret?: (value: number) => FormulaInterpretation;
  detail?: (inputs: FormulaInputs, total: number) => FormulaDetail[];
  example?: {
    inputs: FormulaInputs;
    working: string;
    result: string;
  };
  reference: string;
  applicability: string;
  limitations: string;
  warnings: string[];
  plannedNote?: string;
  tests?: Array<{ inputs: FormulaInputs; expected: number }>;
};

export type FormulaResult =
  | {
      error: string;
      value?: undefined;
      display?: undefined;
      interpretation?: undefined;
      detail?: undefined;
    }
  | {
      error?: undefined;
      value: number;
      display: string;
      interpretation: FormulaInterpretation | null;
      detail: FormulaDetail[] | null;
    };

const SEX: SelectOption[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

const PA_LEVELS: SelectOption[] = [
  { value: "sedentary", label: "Sedentary (little activity)" },
  { value: "low", label: "Low active" },
  { value: "active", label: "Active" },
  { value: "very", label: "Very active" },
];

const PA = {
  sedentary: { male: 1.0, female: 1.0 },
  low: { male: 1.11, female: 1.12 },
  active: { male: 1.25, female: 1.27 },
  very: { male: 1.48, female: 1.45 },
} as const;

export const FORMULA_CATEGORIES = [
  "Anthropometry",
  "Energy expenditure",
  "Protein & macronutrients",
  "Fluids",
  "Growth & paediatrics",
  "Diet adequacy",
] as const;

const round1 = (value: number) => Math.round(value * 10) / 10;

function num(value: number | string) {
  return typeof value === "number" ? value : Number(value);
}

function schofieldAdults(sex: number | string, age: number | string, weight: number | string) {
  const ageN = num(age);
  const weightN = num(weight);
  if (sex === "male") {
    if (ageN < 30) return 15.057 * weightN + 692.2;
    if (ageN < 60) return 11.472 * weightN + 873.1;
    return 11.711 * weightN + 587.7;
  }
  if (ageN < 30) return 14.818 * weightN + 486.6;
  if (ageN < 60) return 8.126 * weightN + 845.6;
  return 9.082 * weightN + 658.5;
}

function bmiClass(value: number): FormulaInterpretation {
  if (value < 16) return { label: "Severe thinness", tone: "red" };
  if (value < 17) return { label: "Moderate thinness", tone: "red" };
  if (value < 18.5) return { label: "Mild thinness", tone: "yellow" };
  if (value < 25) return { label: "Normal range", tone: "green" };
  if (value < 30) return { label: "Overweight (pre-obesity)", tone: "yellow" };
  if (value < 35) return { label: "Obesity class I", tone: "red" };
  if (value < 40) return { label: "Obesity class II", tone: "red" };
  return { label: "Obesity class III", tone: "red" };
}

export const FORMULAS: FormulaDefinition[] = [
  {
    id: "bmi",
    name: "Body mass index (BMI)",
    category: "Anthropometry",
    status: "available",
    equation: "BMI = weight (kg) ÷ height (m)²",
    units: "kg/m²",
    inputs: [
      { key: "weight", label: "Weight", unit: "kg", min: 2, max: 350, step: 0.1 },
      { key: "height", label: "Height", unit: "cm", min: 40, max: 250, step: 0.1 },
    ],
    compute: ({ weight, height }) => num(weight) / (num(height) / 100) ** 2,
    interpret: bmiClass,
    example: {
      inputs: { weight: 70, height: 175 },
      working: "70 ÷ (1.75)² = 70 ÷ 3.0625",
      result: "22.9 kg/m² (normal range)",
    },
    reference:
      "WHO Expert Consultation. Appropriate body-mass index for Asian populations and its implications for policy and intervention strategies. Lancet 2004;363:157–63. WHO adult BMI classification.",
    applicability: "Adults 18 years and older who are not pregnant.",
    limitations:
      "Cannot separate fat mass from lean mass; adult cut-offs do not apply to children, pregnancy or some ethnic groups.",
    warnings: [
      "Interpret together with the clinical picture; BMI alone does not define nutritional status.",
    ],
    tests: [{ inputs: { weight: 70, height: 175 }, expected: 22.857 }],
  },
  {
    id: "weight_change",
    name: "Percentage weight change",
    category: "Anthropometry",
    status: "available",
    equation:
      "% weight change = (current weight − previous weight) ÷ previous weight × 100",
    units: "%",
    inputs: [
      {
        key: "current",
        label: "Current weight",
        unit: "kg",
        min: 1,
        max: 400,
        step: 0.1,
      },
      {
        key: "previous",
        label: "Previous / baseline weight",
        unit: "kg",
        min: 1,
        max: 400,
        step: 0.1,
      },
    ],
    compute: ({ current, previous }) =>
      ((num(current) - num(previous)) / num(previous)) * 100,
    interpret: (value) => ({
      label: `${value > 0 ? "+" : ""}${round1(value)}% ${
        value < 0 ? "loss" : value > 0 ? "gain" : "change"
      }`,
      tone: value <= -10 ? "red" : value <= -5 ? "yellow" : "gray",
    }),
    example: {
      inputs: { current: 58.4, previous: 61.4 },
      working: "(58.4 − 61.4) ÷ 61.4 × 100",
      result: "−4.9%",
    },
    reference:
      "Percentage weight change is a standard anthropometric expression; see WHO/FAO nutrition assessment guidance.",
    applicability: "Any two weight measurements of the same person.",
    limitations:
      "The result depends entirely on the interval between measurements and on fluid shifts.",
    warnings: [
      "Magnitude alone is not a diagnosis: always record the time interval and compare with usual body weight.",
    ],
    tests: [{ inputs: { current: 58.4, previous: 61.4 }, expected: -4.886 }],
  },
  {
    id: "weight_loss_usual",
    name: "Percentage weight loss from usual weight",
    category: "Anthropometry",
    status: "available",
    equation:
      "% weight loss = (usual weight − current weight) ÷ usual weight × 100",
    units: "%",
    inputs: [
      { key: "usual", label: "Usual weight", unit: "kg", min: 1, max: 400, step: 0.1 },
      {
        key: "current",
        label: "Current weight",
        unit: "kg",
        min: 1,
        max: 400,
        step: 0.1,
      },
    ],
    compute: ({ usual, current }) =>
      ((num(usual) - num(current)) / num(usual)) * 100,
    interpret: (value) => ({
      label:
        value > 0
          ? `${round1(value)}% below usual weight`
          : `No loss (${round1(Math.abs(value))}% above usual)`,
      tone: value >= 10 ? "red" : value >= 5 ? "yellow" : "gray",
    }),
    example: {
      inputs: { usual: 65, current: 58 },
      working: "(65 − 58) ÷ 65 × 100",
      result: "10.8%",
    },
    reference:
      "Unintentional weight loss is defined in clinical nutrition assessment literature using usual body weight as the reference.",
    applicability: "Adults with a documented pre-illness or usual weight.",
    limitations: "Usual weight may be recalled and therefore approximate.",
    warnings: [
      "Record how usual weight was obtained (measured, recalled, or from records).",
    ],
    tests: [{ inputs: { usual: 65, current: 58 }, expected: 10.769 }],
  },
  {
    id: "schofield",
    name: "Schofield basal metabolic rate (adults)",
    category: "Energy expenditure",
    status: "available",
    equation:
      "Men 18–29: 15.057W + 692.2 · 30–59: 11.472W + 873.1 · 60+: 11.711W + 587.7\nWomen 18–29: 14.818W + 486.6 · 30–59: 8.126W + 845.6 · 60+: 9.082W + 658.5",
    units: "kcal/day (BMR)",
    inputs: [
      { key: "sex", label: "Sex", type: "select", options: SEX },
      { key: "age", label: "Age", unit: "years", min: 18, max: 100, step: 1 },
      { key: "weight", label: "Weight", unit: "kg", min: 2, max: 350, step: 0.1 },
    ],
    compute: ({ sex, age, weight }) => schofieldAdults(sex, age, weight),
    example: {
      inputs: { sex: "male", age: 25, weight: 70 },
      working: "15.057 × 70 + 692.2",
      result: "1746.2 kcal/day",
    },
    reference:
      "Schofield WN. Predicting basal metabolic rate, new standards and review of previous work. Hum Nutr Clin Nutr 1985;39(Suppl 1):5–41.",
    applicability:
      "Adults 18–70 years when measured resting energy expenditure is unavailable.",
    limitations:
      "The published >70-year band differs between some reproductions of the table; this library applies the 60+ equation and flags older adults for review. Not validated in pregnancy, critical illness or severe obesity.",
    warnings: [
      "BMR is not a total energy requirement. Applying physical activity and illness factors is a clinical decision.",
      "Do not use as a prescription; document which equation and assumptions you used.",
    ],
    tests: [
      { inputs: { sex: "male", age: 25, weight: 70 }, expected: 1746.19 },
      { inputs: { sex: "female", age: 45, weight: 60 }, expected: 1333.16 },
    ],
  },
  {
    id: "harris_benedict",
    name: "Harris–Benedict (Roza & Shizgal revision)",
    category: "Energy expenditure",
    status: "available",
    equation:
      "Men: 88.362 + 13.397W + 4.799H − 5.677A\nWomen: 447.593 + 9.247W + 3.098H − 4.330A",
    units: "kcal/day (BMR)",
    inputs: [
      { key: "sex", label: "Sex", type: "select", options: SEX },
      { key: "weight", label: "Weight", unit: "kg", min: 2, max: 350, step: 0.1 },
      { key: "height", label: "Height", unit: "cm", min: 40, max: 250, step: 0.1 },
      { key: "age", label: "Age", unit: "years", min: 15, max: 110, step: 1 },
    ],
    compute: ({ sex, weight, height, age }) =>
      sex === "male"
        ? 88.362 + 13.397 * num(weight) + 4.799 * num(height) - 5.677 * num(age)
        : 447.593 + 9.247 * num(weight) + 3.098 * num(height) - 4.33 * num(age),
    example: {
      inputs: { sex: "male", weight: 70, height: 175, age: 30 },
      working: "88.362 + 13.397×70 + 4.799×175 − 5.677×30",
      result: "1695.7 kcal/day",
    },
    reference:
      "Roza AM, Shizgal HM. The Harris–Benedict equation reevaluated. Am J Clin Nutr 1984;40:168–82.",
    applicability: "Adults with a measured weight and height.",
    limitations:
      "Tends to overestimate in some groups; derived in a historical population.",
    warnings: [
      "Not a total energy requirement; activity and clinical factors are separate clinical judgements.",
    ],
    tests: [
      {
        inputs: { sex: "male", weight: 70, height: 175, age: 30 },
        expected: 1695.667,
      },
    ],
  },
  {
    id: "mifflin",
    name: "Mifflin–St Jeor resting energy expenditure",
    category: "Energy expenditure",
    status: "available",
    equation: "Men: 10W + 6.25H − 5A + 5\nWomen: 10W + 6.25H − 5A − 161",
    units: "kcal/day (REE)",
    inputs: [
      { key: "sex", label: "Sex", type: "select", options: SEX },
      { key: "weight", label: "Weight", unit: "kg", min: 2, max: 350, step: 0.1 },
      { key: "height", label: "Height", unit: "cm", min: 40, max: 250, step: 0.1 },
      { key: "age", label: "Age", unit: "years", min: 15, max: 110, step: 1 },
    ],
    compute: ({ sex, weight, height, age }) =>
      sex === "male"
        ? 10 * num(weight) + 6.25 * num(height) - 5 * num(age) + 5
        : 10 * num(weight) + 6.25 * num(height) - 5 * num(age) - 161,
    example: {
      inputs: { sex: "male", weight: 70, height: 175, age: 30 },
      working: "10×70 + 6.25×175 − 5×30 + 5",
      result: "1648.8 kcal/day",
    },
    reference:
      "Mifflin MD, St Jeor ST, et al. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr 1990;51:241–7.",
    applicability: "Adults; widely used in ambulatory nutrition practice.",
    limitations: "Not validated for critical illness, pregnancy or children.",
    warnings: [
      "A resting estimate only. Activity and clinical adjustment remain a professional decision.",
    ],
    tests: [
      {
        inputs: { sex: "male", weight: 70, height: 175, age: 30 },
        expected: 1648.75,
      },
    ],
  },
  {
    id: "who_fao_unu",
    name: "WHO/FAO/UNU 2004 adult basal metabolic rate",
    category: "Energy expenditure",
    status: "available",
    equation:
      "Adults 18–29 · 30–59 · 60+ using the Schofield weight-based equations adopted by the 2004 joint report",
    units: "kcal/day (BMR)",
    inputs: [
      { key: "sex", label: "Sex", type: "select", options: SEX },
      { key: "age", label: "Age", unit: "years", min: 18, max: 100, step: 1 },
      { key: "weight", label: "Weight", unit: "kg", min: 2, max: 350, step: 0.1 },
    ],
    compute: ({ sex, age, weight }) => schofieldAdults(sex, age, weight),
    example: {
      inputs: { sex: "female", age: 35, weight: 60 },
      working: "8.126 × 60 + 845.6",
      result: "1333.2 kcal/day",
    },
    reference:
      "FAO/WHO/UNU. Human energy requirements: report of a joint FAO/WHO/UNU expert consultation. Rome: FAO; 2004.",
    applicability: "Adults 18 years and older.",
    limitations:
      "The 2004 report uses the Schofield equations for adults, so results match the Schofield entry here. Child and adolescent equations from the same report are planned.",
    warnings: [
      "Predictive equations are a fallback when measured energy expenditure is unavailable.",
    ],
    tests: [{ inputs: { sex: "female", age: 35, weight: 60 }, expected: 1333.16 }],
  },
  {
    id: "iom_eer",
    name: "IOM estimated energy requirement (adults)",
    category: "Energy expenditure",
    status: "available",
    equation:
      "Men 19+: 662 − 9.53A + PA × (15.91W + 539.6H)\nWomen 19+: 354 − 6.91A + PA × (9.36W + 726H)\nH in metres",
    units: "kcal/day",
    inputs: [
      { key: "sex", label: "Sex", type: "select", options: SEX },
      { key: "age", label: "Age", unit: "years", min: 19, max: 100, step: 1 },
      { key: "weight", label: "Weight", unit: "kg", min: 2, max: 350, step: 0.1 },
      { key: "height", label: "Height", unit: "cm", min: 40, max: 250, step: 0.1 },
      {
        key: "pa",
        label: "Physical activity level",
        type: "select",
        options: PA_LEVELS,
      },
    ],
    compute: ({ sex, age, weight, height, pa }) => {
      const h = num(height) / 100;
      const activity = String(pa) as keyof typeof PA;
      const sexKey = sex === "female" ? "female" : "male";
      const factor = PA[activity]?.[sexKey] ?? 1;
      return sex === "male"
        ? 662 - 9.53 * num(age) + factor * (15.91 * num(weight) + 539.6 * h)
        : 354 - 6.91 * num(age) + factor * (9.36 * num(weight) + 726 * h);
    },
    example: {
      inputs: {
        sex: "male",
        age: 30,
        weight: 70,
        height: 175,
        pa: "sedentary",
      },
      working: "662 − 9.53×30 + 1.00 × (15.91×70 + 539.6×1.75)",
      result: "2434.1 kcal/day",
    },
    reference:
      "Institute of Medicine. Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein and Amino Acids. Washington DC: National Academies Press; 2005.",
    applicability: "Adults 19 years and older with a stated activity level.",
    limitations:
      "Adult equations only. Pregnancy, lactation, children and athletes use separate equations (planned).",
    warnings: [
      "The activity coefficient is an input, not a recommendation. Choose it from the person's actual activity.",
    ],
    tests: [
      {
        inputs: {
          sex: "male",
          age: 30,
          weight: 70,
          height: 175,
          pa: "sedentary",
        },
        expected: 2434.11,
      },
    ],
  },
  {
    id: "holliday_segar",
    name: "Holliday–Segar maintenance fluid estimate",
    category: "Fluids",
    status: "available",
    equation:
      "100 mL/kg for the first 10 kg + 50 mL/kg for the next 10 kg + 20 mL/kg for each kg above 20",
    units: "mL/day",
    inputs: [
      { key: "weight", label: "Body weight", unit: "kg", min: 1, max: 100, step: 0.1 },
    ],
    compute: ({ weight }) => {
      const w = num(weight);
      return (
        100 * Math.min(w, 10) +
        50 * Math.min(Math.max(w - 10, 0), 10) +
        20 * Math.max(w - 20, 0)
      );
    },
    example: {
      inputs: { weight: 25 },
      working: "100×10 + 50×10 + 20×5",
      result: "1600 mL/day",
    },
    reference:
      "Holliday MA, Segar WE. The maintenance need for water in parenteral fluid therapy. Pediatrics 1957;19:823–32.",
    applicability: "Paediatric maintenance fluid estimation.",
    limitations:
      "An estimate for well children; does not account for losses, illness or cardiac/renal restriction.",
    warnings: [
      "This library never prescribes intravenous fluid. Any IV order must be made by the treating clinician.",
      "Electrolyte content is not estimated here.",
    ],
    tests: [{ inputs: { weight: 25 }, expected: 1600 }],
  },
  {
    id: "atwater",
    name: "Macronutrient energy (Atwater factors)",
    category: "Protein & macronutrients",
    status: "available",
    equation: "Energy (kcal) = protein (g) × 4 + carbohydrate (g) × 4 + fat (g) × 9",
    units: "kcal and % of energy",
    inputs: [
      { key: "protein", label: "Protein", unit: "g", min: 0, max: 500, step: 0.1 },
      { key: "carb", label: "Carbohydrate", unit: "g", min: 0, max: 1200, step: 0.1 },
      { key: "fat", label: "Fat", unit: "g", min: 0, max: 500, step: 0.1 },
    ],
    compute: ({ protein, carb, fat }) =>
      num(protein) * 4 + num(carb) * 4 + num(fat) * 9,
    detail: ({ protein, carb, fat }, total) => [
      {
        label: "Protein energy",
        value: `${Math.round(num(protein) * 4)} kcal · ${
          total ? Math.round(((num(protein) * 4) / total) * 100) : 0
        }%`,
      },
      {
        label: "Carbohydrate energy",
        value: `${Math.round(num(carb) * 4)} kcal · ${
          total ? Math.round(((num(carb) * 4) / total) * 100) : 0
        }%`,
      },
      {
        label: "Fat energy",
        value: `${Math.round(num(fat) * 9)} kcal · ${
          total ? Math.round(((num(fat) * 9) / total) * 100) : 0
        }%`,
      },
    ],
    example: {
      inputs: { protein: 20, carb: 50, fat: 30 },
      working: "20×4 + 50×4 + 30×9",
      result: "550 kcal (15% protein, 36% carbohydrate, 49% fat)",
    },
    reference:
      "Atwater WO. The potential energy of food. In: Principles of Nutrition (USDA/FAO energy conversion factors).",
    applicability:
      "Converting a macronutrient total into energy, or checking energy distribution.",
    limitations:
      "Atwater factors are averages across foods; alcohol and fibre are not included.",
    warnings: [
      "Distribution goals are a clinical decision, not a product of this formula.",
    ],
    tests: [{ inputs: { protein: 20, carb: 50, fat: 30 }, expected: 550 }],
  },
  {
    id: "protein_requirement",
    name: "Protein requirement (healthy adult)",
    category: "Protein & macronutrients",
    status: "available",
    equation: "Protein (g/day) = 0.83 g/kg/day × body weight (kg)",
    units: "g/day",
    inputs: [
      { key: "weight", label: "Body weight", unit: "kg", min: 2, max: 350, step: 0.1 },
    ],
    compute: ({ weight }) => 0.83 * num(weight),
    example: {
      inputs: { weight: 60 },
      working: "0.83 × 60",
      result: "49.8 g/day",
    },
    reference:
      "WHO/FAO/UNU. Protein and amino acid requirements in human nutrition. WHO Technical Report Series 935. Geneva: WHO; 2007.",
    applicability: "Healthy adults at maintenance.",
    limitations:
      "This is the safe intake for healthy adults only. Illness, pregnancy, lactation, growth, wounds and renal disease change requirements and are a clinical decision.",
    warnings: [
      "Do not apply disease-specific protein targets from this calculator. Higher or restricted targets must be set by the treating professional.",
    ],
    tests: [{ inputs: { weight: 60 }, expected: 49.8 }],
  },
  {
    id: "nutrient_adequacy",
    name: "Nutrient adequacy",
    category: "Diet adequacy",
    status: "available",
    equation: "% adequacy = (actual intake ÷ target or requirement) × 100",
    units: "%",
    inputs: [
      {
        key: "intake",
        label: "Actual intake",
        unit: "kcal or g",
        min: 0,
        max: 20000,
        step: 0.1,
      },
      {
        key: "target",
        label: "Target or requirement",
        unit: "kcal or g",
        min: 0.1,
        max: 20000,
        step: 0.1,
      },
    ],
    compute: ({ intake, target }) => (num(intake) / num(target)) * 100,
    interpret: (value) => ({
      label: `${Math.round(value)}% of target`,
      tone: value < 75 ? "red" : value < 90 ? "yellow" : value <= 110 ? "green" : "gray",
    }),
    example: {
      inputs: { intake: 1800, target: 2100 },
      working: "(1800 ÷ 2100) × 100",
      result: "86%",
    },
    reference:
      "Standard ratio used in dietary assessment; compare against the target set in the care plan.",
    applicability: "Energy, protein or any nutrient with a documented target.",
    limitations: "Only as good as the intake estimate and the target used.",
    warnings: ["A low percentage is a prompt for review, not a diagnosis."],
    tests: [{ inputs: { intake: 1800, target: 2100 }, expected: 85.714 }],
  },
  {
    id: "adult_fluid",
    name: "Adult fluid requirement (mL/kg)",
    category: "Fluids",
    status: "planned",
    equation: "Not implemented",
    units: "mL/day",
    inputs: [],
    plannedNote:
      "mL/kg fluid estimates vary by source, clinical condition and losses, and no single equation is accepted for all adults. Planned only after the reference set used by the clinic is agreed and documented. Until then, set fluid targets from the care plan and clinical assessment.",
    reference: "To be confirmed against the clinic's adopted guideline.",
    applicability: "Adults.",
    limitations: "No verified universal equation is bundled.",
    warnings: ["Never use this library to prescribe intravenous fluids."],
  },
  {
    id: "growth_zscore",
    name: "Growth Z-scores (WHO child growth standards)",
    category: "Growth & paediatrics",
    status: "planned",
    equation: "Z = ((measurement ÷ M)^L − 1) ÷ (L × S)  — LMS method",
    units: "Z-score",
    inputs: [],
    plannedNote:
      "Requires the WHO LMS reference tables for weight-for-age, length/height-for-age, weight-for-length and BMI-for-age. The tables are not bundled, so no Z-score is calculated here. Use WHO Anthro software or the official WHO tables and record the source.",
    reference: "WHO Child Growth Standards. Geneva: World Health Organization; 2006.",
    applicability:
      "Children 0–5 years (and 5–19 years with the WHO 2007 reference).",
    limitations:
      "The LMS coefficients must come from the official tables; they are deliberately not entered by hand.",
    warnings: ["Do not estimate Z-scores from memory or approximation."],
  },
  {
    id: "muac_classification",
    name: "MUAC classification",
    category: "Growth & paediatrics",
    status: "planned",
    equation: "Classification by age- and group-specific cut-offs",
    units: "cm",
    inputs: [],
    plannedNote:
      "Cut-offs differ by age group, pregnancy status and setting. MUAC is captured in the assessment; classification is marked planned until the clinic's reference cut-offs are configured.",
    reference:
      "WHO/UNICEF community-based management of acute malnutrition guidance.",
    applicability:
      "Children 6–59 months, pregnant/lactating women, adults (setting-specific).",
    limitations: "Reference cut-offs are not bundled.",
    warnings: [
      "MUAC alone does not diagnose malnutrition; use with the full assessment.",
    ],
  },
];

export const FORMULA_MAP = Object.fromEntries(
  FORMULAS.map((formula) => [formula.id, formula]),
) as Record<string, FormulaDefinition>;

export function getFormula(id?: string | null) {
  if (!id) return null;
  return FORMULA_MAP[id] ?? null;
}

export function runTests(formula: FormulaDefinition) {
  if (!formula.compute || !formula.tests) return null;
  const results = formula.tests.map((test) => {
    const value = formula.compute!(test.inputs);
    const pass =
      Math.abs(value - test.expected) <=
      Math.max(0.05, Math.abs(test.expected) * 0.001);
    return { ...test, value, pass };
  });
  return {
    results,
    passed: results.filter((result) => result.pass).length,
    total: results.length,
  };
}

export function calculate(
  formula: FormulaDefinition,
  inputs: Record<string, string>,
): FormulaResult {
  if (!formula.compute) {
    return { error: "This formula is planned and does not calculate yet." };
  }

  for (const field of formula.inputs) {
    const raw = inputs[field.key];
    if (field.type === "select") {
      if (!raw) return { error: `Choose a value for ${field.label}.` };
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) {
      return { error: `${field.label} must be a positive number.` };
    }
    if (field.min != null && value < field.min) {
      return { error: `${field.label} must be at least ${field.min}.` };
    }
    if (field.max != null && value > field.max) {
      return { error: `${field.label} must be at most ${field.max}.` };
    }
  }

  const value = formula.compute(inputs);
  if (!Number.isFinite(value)) {
    return { error: "The inputs do not produce a valid result." };
  }

  return {
    value,
    display: `${round1(value)} ${formula.units}`,
    interpretation: formula.interpret ? formula.interpret(value) : null,
    detail: formula.detail ? formula.detail(inputs, value) : null,
  };
}
