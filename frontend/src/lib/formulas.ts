// NutriCare calculation library.
// Only equations that can be traced to a published source are available for use.
// Anything that needs reference tables we do not bundle is marked "planned" and
// never estimates a value. No formula here prescribes treatment.

import type { Tone } from "@/lib/format";
import { PAEDIATRIC_FORMULAS } from "@/lib/paediatric-formulas";
import {
  WHO_LMS_SOURCE,
  whoGrowthZScore,
  whoZInterpretation,
  type GrowthIndicator,
  type GrowthSex,
} from "@/lib/who-growth";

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
  interpret?: (
    value: number,
    inputs?: FormulaInputs,
  ) => FormulaInterpretation;
  detail?: (inputs: FormulaInputs, total: number) => FormulaDetail[];
  example?: {
    inputs: FormulaInputs;
    working: string;
    result: string;
  };
  reference: string;
  /** Short source chip shown in the Formulas tab / dialog. */
  sourceLabel?: string;
  /** Citation year or edition label for auditability. */
  referenceYear?: number | string;
  /** When true, the dialog offers override + reason and calculation logging. */
  allowsOverride?: boolean;
  applicability: string;
  limitations: string;
  warnings: string[];
  plannedNote?: string;
  tests?: Array<{ inputs: FormulaInputs; expected: number }>;
};

/** Structured payload stored with each saved formula calculation. */
export type FormulaAuditPayload = {
  equation_name: string;
  formula_id: string;
  reference: string;
  reference_year: string | null;
  source_label: string | null;
  age_band: string | null;
  sex: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  factor: string | null;
  units: string;
  calculated_value: number;
  final_value: number;
  overridden: boolean;
  override_reason: string | null;
  inputs: FormulaInputs;
  detail: FormulaDetail[] | null;
  calculated_at: string;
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
      "The 2004 report uses the Schofield equations for adults, so results match the Schofield entry here. Child and adolescent Schofield/WHO REE calculators are available as separate Formulas tab entries.",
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
      "Adult equations only. Pregnancy, lactation and children use separate equations (planned). Athlete total energy expenditure needs sport-specific clinical judgment; the protein and sweat tools elsewhere in this library do not replace a dedicated athlete TEE equation.",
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
    id: "athlete_protein",
    name: "Athlete protein range (g/kg)",
    category: "Protein & macronutrients",
    status: "available",
    equation: "Protein (g/day) = selected rate (g/kg/day) × body weight (kg)",
    units: "g/day",
    inputs: [
      {
        key: "weight",
        label: "Body weight",
        unit: "kg",
        min: 30,
        max: 250,
        step: 0.1,
      },
      {
        key: "rate",
        label: "Protein rate band",
        type: "select",
        options: [
          { value: "1.2", label: "1.2 g/kg/day (lower endurance band)" },
          { value: "1.4", label: "1.4 g/kg/day" },
          { value: "1.6", label: "1.6 g/kg/day (mid strength/endurance)" },
          { value: "1.8", label: "1.8 g/kg/day" },
          { value: "2.0", label: "2.0 g/kg/day (upper training band)" },
        ],
      },
    ],
    compute: ({ weight, rate }) => num(weight) * num(rate),
    detail: ({ weight, rate }, total) => [
      {
        label: "Rate used",
        value: `${num(rate)} g/kg/day × ${num(weight)} kg`,
      },
      {
        label: "Estimated protein",
        value: `${round1(total)} g/day`,
      },
      {
        label: "Common published band",
        value: "About 1.2–2.0 g/kg/day for many training athletes",
      },
    ],
    example: {
      inputs: { weight: 70, rate: "1.6" },
      working: "70 × 1.6",
      result: "112 g/day",
    },
    reference:
      "Thomas DT, Erdman KA, Burke LM. Position of the Academy of Nutrition and Dietetics, Dietitians of Canada, and the American College of Sports Medicine: Nutrition and Athletic Performance. J Acad Nutr Diet. 2016;116(3):501-528. ISSN position stands also cite roughly 1.4–2.0 g/kg/day for many exercising individuals.",
    applicability:
      "Starting protein estimate for generally healthy athletes when the clinician selects a rate within the published training band.",
    limitations:
      "Not validated as a prescription. Illness, renal disease, disordered eating, weight cutting in adolescents and medical protein restriction change requirements. Total energy and timing still need clinical judgment.",
    warnings: [
      "Do not use this calculator to push aggressive weight cutting or to override medical protein limits.",
      "Choose and document the rate that matches the sport, training load and clinical picture.",
    ],
    tests: [
      { inputs: { weight: 70, rate: "1.6" }, expected: 112 },
      { inputs: { weight: 60, rate: "1.2" }, expected: 72 },
    ],
  },
  {
    id: "sweat_replacement",
    name: "Sweat replacement estimate",
    category: "Fluids",
    status: "available",
    equation:
      "Fluid to replace (mL) = (pre-session body mass − post-session body mass) × 1000 × replacement factor",
    units: "mL",
    inputs: [
      {
        key: "pre_weight",
        label: "Pre-session body mass",
        unit: "kg",
        min: 20,
        max: 250,
        step: 0.01,
      },
      {
        key: "post_weight",
        label: "Post-session body mass",
        unit: "kg",
        min: 20,
        max: 250,
        step: 0.01,
      },
      {
        key: "factor",
        label: "Replacement factor",
        type: "select",
        options: [
          { value: "1.0", label: "1.0 × mass lost (match loss)" },
          { value: "1.25", label: "1.25 × mass lost" },
          { value: "1.5", label: "1.5 × mass lost (upper ACSM-style)" },
        ],
      },
    ],
    compute: ({ pre_weight, post_weight, factor }) => {
      const lostKg = num(pre_weight) - num(post_weight);
      if (lostKg < 0) return 0;
      return Math.round(lostKg * 1000 * num(factor));
    },
    detail: ({ pre_weight, post_weight, factor }, total) => {
      const lostKg = Math.max(0, num(pre_weight) - num(post_weight));
      return [
        {
          label: "Mass lost",
          value: `${round1(lostKg)} kg (${Math.round(lostKg * 1000)} mL equivalent)`,
        },
        {
          label: "Factor used",
          value: `${num(factor)} × mass lost`,
        },
        {
          label: "Estimated replacement volume",
          value: `${Math.round(total)} mL (${round1(total / 1000)} L)`,
        },
      ];
    },
    example: {
      inputs: { pre_weight: 70, post_weight: 69.2, factor: "1.25" },
      working: "(70 − 69.2) × 1000 × 1.25",
      result: "1000 mL",
    },
    reference:
      "American College of Sports Medicine position stands on exercise and fluid replacement summarise replacing sweat losses from body-mass change, often about 1.25–1.5 L fluid per kg body mass lost, adjusted for individual tolerance and ongoing losses.",
    applicability:
      "Field estimate of fluid to replace after a session when pre- and post-session body mass are measured under similar clothing conditions.",
    limitations:
      "Ignores urine/stool losses, food/fluid intake during the session, and individual sweat sodium. Not for medical dehydration treatment or IV fluids. Hot climates and high sweat rates need clinical judgment.",
    warnings: [
      "Never use this library to prescribe intravenous fluids.",
      "Rapid intentional weight cutting in young athletes needs clinical and safeguarding review.",
    ],
    tests: [
      {
        inputs: { pre_weight: 70, post_weight: 69.2, factor: "1.25" },
        expected: 1000,
      },
      {
        inputs: { pre_weight: 65, post_weight: 64, factor: "1.0" },
        expected: 1000,
      },
    ],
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
    status: "available",
    equation:
      "Daily fluid (mL) = body weight (kg) × selected rate (mL/kg/day)",
    units: "mL/day",
    inputs: [
      {
        key: "weight",
        label: "Body weight",
        unit: "kg",
        min: 30,
        max: 250,
        step: 0.1,
      },
      {
        key: "rate",
        label: "Maintenance rate",
        type: "select",
        options: [
          {
            value: "25",
            label: "25 mL/kg/day (older / restricted)",
          },
          {
            value: "30",
            label: "30 mL/kg/day (usual adult maintenance)",
          },
          {
            value: "35",
            label: "35 mL/kg/day (higher end of maintenance)",
          },
        ],
      },
    ],
    compute: ({ weight, rate }) => num(weight) * num(rate),
    detail: ({ weight, rate }, total) => [
      {
        label: "Rate used",
        value: `${num(rate)} mL/kg/day × ${num(weight)} kg`,
      },
      {
        label: "Estimated daily fluid",
        value: `${Math.round(total)} mL/day (${round1(total / 1000)} L/day)`,
      },
    ],
    example: {
      inputs: { weight: 70, rate: "30" },
      working: "70 × 30",
      result: "2100 mL/day",
    },
    reference:
      "Common clinical nutrition maintenance range ≈25–35 mL/kg/day for adults (e.g. ESPEN practical guidance and hospital nutrition manuals). Select the rate used by the clinic protocol.",
    applicability:
      "Adults needing a starting oral/enteral maintenance fluid estimate.",
    limitations:
      "Not for acute resuscitation, burns, heart/renal failure, fever, GI losses or IV prescribing. Adjust for clinical losses and restrictions.",
    warnings: [
      "Never use this library to prescribe intravenous fluids.",
      "Choose the rate that matches the clinic guideline; document which rate was used.",
    ],
    tests: [
      { inputs: { weight: 70, rate: "30" }, expected: 2100 },
      { inputs: { weight: 60, rate: "25" }, expected: 1500 },
    ],
  },
  {
    id: "growth_zscore",
    name: "Growth Z-scores (WHO child growth standards)",
    category: "Growth & paediatrics",
    status: "available",
    equation: "Z = ((measurement ÷ M)^L − 1) ÷ (L × S)  — LMS method",
    units: "Z-score",
    inputs: [
      {
        key: "indicator",
        label: "Indicator",
        type: "select",
        options: [
          { value: "wfa", label: "Weight-for-age" },
          { value: "lfa", label: "Length/height-for-age" },
          { value: "wfl", label: "Weight-for-length" },
          { value: "bfa", label: "BMI-for-age" },
          { value: "hcfa", label: "Head circumference-for-age" },
        ],
      },
      {
        key: "sex",
        label: "Sex",
        type: "select",
        options: SEX,
      },
      {
        key: "age_months",
        label: "Age (completed months) — for WFA / LFA / BMI / HCFA",
        unit: "months",
        min: 0,
        max: 228,
        step: 0.1,
      },
      {
        key: "length_cm",
        label: "Recumbent length — for WFL only",
        unit: "cm",
        min: 45,
        max: 110,
        step: 0.1,
      },
      {
        key: "measurement",
        label:
          "Measurement (kg, cm, or kg/m² for BMI-for-age)",
        unit: "kg / cm / kg/m²",
        min: 1,
        max: 120,
        step: 0.01,
      },
    ],
    compute: (inputs) => {
      const indicator = String(inputs.indicator) as GrowthIndicator;
      const sex = String(inputs.sex) as GrowthSex;
      const measurement = num(inputs.measurement);
      const index =
        indicator === "wfl" ? num(inputs.length_cm) : num(inputs.age_months);
      if (indicator !== "wfl" && !Number.isFinite(num(inputs.age_months))) {
        throw new Error("Enter age in completed months (0–228).");
      }
      if (indicator === "wfl" && !Number.isFinite(num(inputs.length_cm))) {
        throw new Error("Enter recumbent length (45–110 cm) for weight-for-length.");
      }
      const result = whoGrowthZScore({
        indicator,
        sex,
        measurement,
        index,
      });
      if (result.error === "out_of_range") {
        throw new Error(
          indicator === "wfl"
            ? "Length is outside the bundled WHO weight-for-length table (45–110 cm)."
            : "Age is outside the bundled WHO table for this indicator (WFA to 10y, HFA/BMI to 19y, HCFA to 60 mo).",
        );
      }
      if (result.error || result.z == null) {
        throw new Error("Could not calculate a Z-score from these inputs.");
      }
      return result.z;
    },
    interpret: (value) => whoZInterpretation(value),
    detail: (inputs, total) => {
      const indicator = String(inputs.indicator);
      const labels: Record<string, string> = {
        wfa: "Weight-for-age",
        lfa: "Length/height-for-age",
        wfl: "Weight-for-length",
        bfa: "BMI-for-age",
        hcfa: "Head circumference-for-age",
      };
      return [
        {
          label: "Indicator",
          value: labels[indicator] ?? indicator,
        },
        {
          label: "Z-score",
          value: String(Math.round(total * 100) / 100),
        },
        {
          label: "Table coverage",
          value:
            "WHO Child Growth Standards + Reference 2007 (WFA to 10y; HFA/BMI to 19y; HCFA to 60 mo; WFL 45–110 cm)",
        },
      ];
    },
    example: {
      inputs: {
        indicator: "wfa",
        sex: "male",
        age_months: 9,
        length_cm: 70,
        measurement: 8.9,
      },
      working: "LMS Z from WHO WFA boy tables at 9 months for 8.9 kg (near median)",
      result: "≈ 0 Z",
    },
    reference: `WHO Child Growth Standards (2006) and Growth Reference 2007. LMS tables: ${WHO_LMS_SOURCE}`,
    applicability:
      "Birth to 19 years depending on indicator: WFA to 10y, length/height-for-age and BMI-for-age to 19y, HCFA to 60 months, WFL 45–110 cm.",
    limitations:
      "Fenton 2013 preterm LMS is licence-gated and not bundled by default. Prefer recumbent length under 24 months and standing height thereafter.",
    warnings: [
      "Record which indicator and table were used.",
      "Z-scores support assessment; they are not a diagnosis on their own.",
    ],
    tests: [
      {
        inputs: {
          indicator: "wfa",
          sex: "male",
          age_months: 9,
          length_cm: 70,
          measurement: 8.9014,
        },
        expected: 0,
      },
      {
        inputs: {
          indicator: "lfa",
          sex: "female",
          age_months: 12,
          length_cm: 70,
          measurement: 74.015,
        },
        expected: 0,
      },
      {
        inputs: {
          indicator: "bfa",
          sex: "male",
          age_months: 24,
          length_cm: 70,
          measurement: 16.0189,
        },
        expected: 0,
      },
      {
        inputs: {
          indicator: "hcfa",
          sex: "male",
          age_months: 0,
          length_cm: 50,
          measurement: 34.4618,
        },
        expected: 0,
      },
      // Height-for-age median boys at 61 months (WHO 2007) ≈ 110.2647 → Z ≈ 0
      {
        inputs: {
          indicator: "lfa",
          sex: "male",
          age_months: 61,
          length_cm: 70,
          measurement: 110.2647,
        },
        expected: 0,
      },
    ],
  },
  {
    id: "fenton_zscore",
    name: "Fenton 2013 preterm Z-scores",
    category: "Growth & paediatrics",
    status: "planned",
    equation: "Z = ((measurement ÷ M)^L − 1) ÷ (L × S) — LMS at postmenstrual age",
    units: "Z-score",
    inputs: [
      {
        key: "indicator",
        label: "Indicator",
        type: "select",
        options: [
          { value: "weight", label: "Weight-for-PMA" },
          { value: "length", label: "Length-for-PMA" },
          { value: "hc", label: "Head circumference-for-PMA" },
        ],
      },
      {
        key: "sex",
        label: "Sex",
        type: "select",
        options: SEX,
      },
      {
        key: "pma_weeks",
        label: "Postmenstrual age",
        unit: "weeks",
        min: 22,
        max: 50,
        step: 0.1,
      },
      {
        key: "measurement",
        label: "Measurement",
        unit: "kg or cm",
        min: 0.2,
        max: 80,
        step: 0.01,
      },
    ],
    plannedNote:
      "Fenton 2013 LMS parameters are available from the author by licence only and are not redistributed with NutriCare. After you obtain a licence, place CSVs in tools/fenton-lms-raw/ and run node tools/build-fenton-lms.mjs to enable scoring in Assessment and this formula.",
    reference:
      "Fenton TR, Kim JH. A systematic review and meta-analysis to revise the Fenton growth chart for preterm infants. BMC Pediatrics. 2013;13:59.",
    applicability:
      "Preterm infants at postmenstrual age 22–50 weeks once licensed LMS tables are installed.",
    limitations:
      "Not calculated until licensed LMS data is built locally. Do not invent Fenton values from memory.",
    warnings: [
      "Commercial redistribution of Fenton LMS requires a licence (Innovate Calgary / Dr Tanis Fenton).",
    ],
  },
  {
    id: "muac_classification",
    name: "MUAC classification",
    category: "Growth & paediatrics",
    status: "available",
    equation: "Classify MUAC (cm) using WHO/UNICEF age-group cut-offs",
    units: "cm",
    inputs: [
      {
        key: "group",
        label: "Group",
        type: "select",
        options: [
          { value: "child_6_59", label: "Child 6–59 months" },
          {
            value: "plw",
            label: "Pregnant / lactating woman (adult MUAC)",
          },
          { value: "adult", label: "Non-pregnant adult" },
        ],
      },
      {
        key: "muac",
        label: "MUAC",
        unit: "cm",
        min: 5,
        max: 50,
        step: 0.1,
      },
    ],
    compute: ({ muac }) => num(muac),
    interpret: (value, inputs) => {
      const group = String(inputs?.group ?? "child_6_59");
      if (group === "child_6_59") {
        if (value < 11.5) {
          return { label: "SAM (MUAC < 11.5 cm)", tone: "red" };
        }
        if (value < 12.5) {
          return { label: "MAM (MUAC 11.5 to < 12.5 cm)", tone: "yellow" };
        }
        return { label: "Not acute malnutrition by MUAC (≥ 12.5 cm)", tone: "green" };
      }
      // Adult / PLW: common humanitarian screening cut-offs
      if (value < 19) {
        return { label: "Severe (MUAC < 19 cm)", tone: "red" };
      }
      if (value < 21) {
        return {
          label: "Moderate risk (MUAC 19 to < 21 cm)",
          tone: "yellow",
        };
      }
      if (value < 23) {
        return {
          label: "At risk / mild (MUAC 21 to < 23 cm)",
          tone: "yellow",
        };
      }
      return { label: "Above common adult risk cut-offs (≥ 23 cm)", tone: "green" };
    },
    detail: (inputs, total) => {
      const group = String(inputs.group);
      const cut =
        group === "child_6_59"
          ? "SAM < 11.5 cm; MAM 11.5–<12.5 cm; ≥12.5 cm not AM by MUAC (WHO/UNICEF)"
          : "Common adult/PLW screening: <19 severe; 19–<21 moderate; 21–<23 at risk; ≥23 above risk cut-offs";
      return [
        { label: "MUAC", value: `${round1(total)} cm` },
        { label: "Cut-offs applied", value: cut },
      ];
    },
    example: {
      inputs: { group: "child_6_59", muac: 11.2 },
      working: "11.2 cm compared with WHO/UNICEF 6–59 month cut-offs",
      result: "SAM (< 11.5 cm)",
    },
    reference:
      "WHO/UNICEF. WHO child growth standards and the identification of severe acute malnutrition in infants and children. Geneva: WHO; 2009. Adult/PLW cut-offs follow common CMAM/humanitarian screening practice (document the national protocol in use).",
    applicability:
      "Children 6–59 months (standard WHO/UNICEF). Adults and pregnant/lactating women using commonly cited screening thresholds — confirm against national CMAM guidelines.",
    limitations:
      "National protocols may use different adult/PLW cut-offs. Oedema and WHZ remain part of SAM/MAM case definition for children.",
    warnings: [
      "MUAC alone does not diagnose malnutrition; use with the full assessment.",
      "For adults/PLW, verify the clinic or national cut-offs before programme decisions.",
    ],
    tests: [
      { inputs: { group: "child_6_59", muac: 11.2 }, expected: 11.2 },
      { inputs: { group: "child_6_59", muac: 12.0 }, expected: 12.0 },
      { inputs: { group: "adult", muac: 22.5 }, expected: 22.5 },
    ],
  },
  ...PAEDIATRIC_FORMULAS,
];

export const FORMULA_MAP = Object.fromEntries(
  FORMULAS.map((formula) => [formula.id, formula]),
) as Record<string, FormulaDefinition>;

function detailValue(
  detail: FormulaDetail[] | null | undefined,
  label: string,
) {
  return detail?.find((row) => row.label === label)?.value ?? null;
}

/** Build the audit payload for a calculated (and optionally overridden) result. */
export function buildFormulaAuditPayload(args: {
  formula: FormulaDefinition;
  inputs: FormulaInputs;
  calculatedValue: number;
  finalValue: number;
  overridden: boolean;
  overrideReason?: string | null;
  detail?: FormulaDetail[] | null;
}): FormulaAuditPayload {
  const detail = args.detail ?? null;
  const weightRaw = args.inputs.weight ?? args.inputs.weight_kg;
  const heightRaw = args.inputs.height ?? args.inputs.height_cm;
  const factor =
    detailValue(detail, "Factor value") ??
    detailValue(detail, "Dose used") ??
    detailValue(detail, "Rate used") ??
    (args.inputs.stress != null
      ? String(args.inputs.stress)
      : args.inputs.activity != null
        ? String(args.inputs.activity)
        : args.inputs.dose != null
          ? String(args.inputs.dose)
          : null);
  return {
    equation_name: args.formula.name,
    formula_id: args.formula.id,
    reference: args.formula.reference,
    reference_year:
      args.formula.referenceYear != null
        ? String(args.formula.referenceYear)
        : detailValue(detail, "Reference year"),
    source_label: args.formula.sourceLabel ?? null,
    age_band:
      detailValue(detail, "Age band") ??
      (args.inputs.age_band != null ? String(args.inputs.age_band) : null),
    sex: args.inputs.sex != null ? String(args.inputs.sex) : null,
    weight_kg:
      weightRaw != null && weightRaw !== "" && Number.isFinite(num(weightRaw))
        ? num(weightRaw)
        : null,
    height_cm:
      heightRaw != null && heightRaw !== "" && Number.isFinite(num(heightRaw))
        ? num(heightRaw)
        : null,
    factor,
    units: args.formula.units,
    calculated_value: args.calculatedValue,
    final_value: args.finalValue,
    overridden: args.overridden,
    override_reason: args.overridden
      ? String(args.overrideReason ?? "").trim() || null
      : null,
    inputs: args.inputs,
    detail,
    calculated_at: new Date().toISOString(),
  };
}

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
      if (!raw || raw === "__choose__") {
        return { error: `Choose a value for ${field.label}.` };
      }
      continue;
    }
    // Conditional fields: age only required for WFA/LFA; length for WFL
    if (
      formula.id === "growth_zscore" &&
      field.key === "age_months" &&
      inputs.indicator === "wfl"
    ) {
      continue;
    }
    if (
      formula.id === "growth_zscore" &&
      field.key === "length_cm" &&
      inputs.indicator !== "wfl"
    ) {
      continue;
    }
    const value = Number(raw);
    const allowsZero = field.min === 0;
    if (!Number.isFinite(value) || (!allowsZero && value <= 0)) {
      return {
        error: allowsZero
          ? `${field.label} must be a number.`
          : `${field.label} must be a positive number.`,
      };
    }
    if (allowsZero && value < 0) {
      return { error: `${field.label} cannot be negative.` };
    }
    if (field.min != null && value < field.min) {
      return { error: `${field.label} must be at least ${field.min}.` };
    }
    if (field.max != null && value > field.max) {
      return { error: `${field.label} must be at most ${field.max}.` };
    }
  }

  let value: number;
  try {
    value = formula.compute(inputs);
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "The inputs do not produce a valid result.",
    };
  }
  if (!Number.isFinite(value)) {
    return { error: "The inputs do not produce a valid result." };
  }

  return {
    value,
    display: `${round1(value)} ${formula.units}`,
    interpretation: formula.interpret
      ? formula.interpret(value, inputs)
      : null,
    detail: formula.detail ? formula.detail(inputs, value) : null,
  };
}
