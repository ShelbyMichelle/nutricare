import { todayISO } from "@/lib/format";

export type AdimeFormValues = Record<
  string,
  string | number | null | undefined
>;

export type AdimeErrors = Record<string, string>;

const blank = (value: string | number | null | undefined) =>
  value === "" || value === null || value === undefined;

const range = (
  errors: AdimeErrors,
  key: string,
  value: string | number | null | undefined,
  min: number,
  max: number,
  label: string,
) => {
  if (blank(value)) return;
  const n = Number(value);
  if (!Number.isFinite(n)) {
    errors[key] = `${label} must be a number.`;
    return;
  }
  if (n < min || n > max) {
    errors[key] = `${label} should be between ${min} and ${max}.`;
  }
};

const dateRule = (
  errors: AdimeErrors,
  key: string,
  value: string | number | null | undefined,
  label: string,
  floor?: string,
) => {
  if (blank(value)) {
    errors[key] = `${label} is required.`;
    return;
  }
  const date = String(value);
  if (date > todayISO()) errors[key] = `${label} cannot be in the future.`;
  if (floor && date < floor) {
    errors[key] = `${label} cannot be before the ${floor} date.`;
  }
};

export function validateAssessment(form: AdimeFormValues): AdimeErrors {
  const errors: AdimeErrors = {};
  dateRule(errors, "assessment_date", form.assessment_date, "Assessment date");
  range(errors, "weight_kg", form.weight_kg, 0.5, 400, "Weight");
  range(errors, "height_cm", form.height_cm, 20, 250, "Height");
  range(errors, "length_cm", form.length_cm, 20, 120, "Length");
  range(errors, "muac_cm", form.muac_cm, 5, 60, "MUAC");
  range(
    errors,
    "head_circumference_cm",
    form.head_circumference_cm,
    15,
    70,
    "Head circumference",
  );
  range(errors, "waist_cm", form.waist_cm, 20, 250, "Waist");
  range(errors, "hip_cm", form.hip_cm, 20, 250, "Hip");
  range(
    errors,
    "triceps_skinfold_mm",
    form.triceps_skinfold_mm,
    1,
    80,
    "Triceps skinfold",
  );
  range(
    errors,
    "subscapular_skinfold_mm",
    form.subscapular_skinfold_mm,
    1,
    80,
    "Subscapular skinfold",
  );
  range(errors, "usual_weight_kg", form.usual_weight_kg, 0.5, 400, "Usual weight");
  range(
    errors,
    "previous_weight_kg",
    form.previous_weight_kg,
    0.5,
    400,
    "Previous weight",
  );

  const measured = [
    "weight_kg",
    "height_cm",
    "length_cm",
    "muac_cm",
    "head_circumference_cm",
    "waist_cm",
    "hip_cm",
  ].some((key) => !blank(form[key]));
  if (!measured) {
    errors.weight_kg =
      "Record at least one measurement: weight, height, MUAC or length.";
  }
  return errors;
}

export function validateDiagnosis(form: AdimeFormValues): AdimeErrors {
  const errors: AdimeErrors = {};
  if (!form.assessment_id) {
    errors.assessment_id = "Select the assessment that provides the evidence.";
  }
  if (!form.problem || String(form.problem).trim().length < 3) {
    errors.problem = "State the nutrition problem.";
  }
  if (!form.etiology || String(form.etiology).trim().length < 3) {
    errors.etiology = "State what is causing the problem.";
  }
  if (!form.signs || String(form.signs).trim().length < 3) {
    errors.signs = "Add the signs and symptoms from the assessment.";
  }
  if (!form.statement || String(form.statement).trim().length < 10) {
    errors.statement = "The PES statement must be complete.";
  }
  return errors;
}

export function validateIntervention(form: AdimeFormValues): AdimeErrors {
  const errors: AdimeErrors = {};
  dateRule(
    errors,
    "intervention_date",
    form.intervention_date,
    "Intervention date",
  );
  if (!form.goals || String(form.goals).trim().length < 3) {
    errors.goals = "Write at least one measurable goal.";
  }
  range(errors, "energy_kcal", form.energy_kcal, 100, 8000, "Energy target");
  range(errors, "protein_g", form.protein_g, 1, 500, "Protein target");
  range(errors, "carb_g", form.carb_g, 1, 2000, "Carbohydrate target");
  range(errors, "fat_g", form.fat_g, 1, 500, "Fat target");
  range(errors, "fluid_ml", form.fluid_ml, 100, 15000, "Fluid target");
  if (
    !blank(form.review_date) &&
    form.intervention_date &&
    String(form.review_date) < String(form.intervention_date)
  ) {
    errors.review_date =
      "The review date must be on or after the intervention date.";
  }
  return errors;
}

export function validateObservation(form: AdimeFormValues): AdimeErrors {
  const errors: AdimeErrors = {};
  dateRule(
    errors,
    "observation_date",
    form.observation_date,
    "Observation date",
  );
  range(errors, "weight_kg", form.weight_kg, 0.5, 400, "Weight");
  range(errors, "height_cm", form.height_cm, 20, 250, "Height");
  range(errors, "muac_cm", form.muac_cm, 5, 60, "MUAC");
  range(
    errors,
    "energy_intake_kcal",
    form.energy_intake_kcal,
    0,
    12000,
    "Energy intake",
  );
  range(
    errors,
    "protein_intake_g",
    form.protein_intake_g,
    0,
    600,
    "Protein intake",
  );

  const observed = [
    "weight_kg",
    "muac_cm",
    "energy_intake_kcal",
    "protein_intake_g",
  ].some((key) => !blank(form[key]));
  if (!observed) {
    errors.weight_kg =
      "Record at least one observation: weight, MUAC or intake.";
  }
  return errors;
}

export function validateEvaluation(form: AdimeFormValues): AdimeErrors {
  const errors: AdimeErrors = {};
  dateRule(errors, "evaluation_date", form.evaluation_date, "Evaluation date");
  if (!form.outcome) {
    errors.outcome = "Choose the outcome of the intervention.";
  }
  if (!form.summary || String(form.summary).trim().length < 5) {
    errors.summary = "Summarise what the monitoring shows.";
  }
  if (
    !blank(form.next_review_date) &&
    form.evaluation_date &&
    String(form.next_review_date) < String(form.evaluation_date)
  ) {
    errors.next_review_date =
      "The next review must be on or after the evaluation date.";
  }
  return errors;
}

export const hasErrors = (errors: AdimeErrors) =>
  Object.keys(errors).length > 0;
