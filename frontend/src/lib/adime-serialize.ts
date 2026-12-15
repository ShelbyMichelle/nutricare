import type {
  AssessmentRow,
  EvaluationRow,
  InterventionRow,
  MonitoringRecordRow,
  NutritionDiagnosisRow,
} from "@/lib/schema";

export function serializeAssessment(row: AssessmentRow) {
  return {
    id: row.id,
    patient_id: row.patientId,
    assessment_date: row.assessmentDate,
    weight_kg: row.weightKg,
    height_cm: row.heightCm,
    length_cm: row.lengthCm,
    bmi: row.bmi,
    muac_cm: row.muacCm,
    head_circumference_cm: row.headCircumferenceCm,
    waist_cm: row.waistCm,
    hip_cm: row.hipCm,
    triceps_skinfold_mm: row.tricepsSkinfoldMm,
    subscapular_skinfold_mm: row.subscapularSkinfoldMm,
    usual_weight_kg: row.usualWeightKg,
    previous_weight_kg: row.previousWeightKg,
    percent_weight_change: row.percentWeightChange,
    weight_history: row.weightHistory,
    reason_for_visit: row.reasonForVisit,
    medical_history: row.medicalHistory,
    medical_diagnosis: row.medicalDiagnosis,
    symptoms: row.symptoms,
    clinical_findings: row.clinicalFindings,
    medications: row.medications,
    labs: row.labs,
    appetite: row.appetite,
    allergies: row.allergies,
    preferences: row.preferences,
    food_availability: row.foodAvailability,
    dietary_recall: row.dietaryRecall,
    usual_intake: row.usualIntake,
    food_frequency: row.foodFrequency,
    dietary_restrictions: row.dietaryRestrictions,
    feeding_difficulties: row.feedingDifficulties,
    nfpe_findings: row.nfpeFindings,
    social_context: row.socialContext,
    supplements: row.supplements,
    athlete_session: row.athleteSession ?? {},
    notes: row.notes,
    status: row.status ?? "completed",
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export function serializeDiagnosis(row: NutritionDiagnosisRow) {
  return {
    id: row.id,
    patient_id: row.patientId,
    assessment_id: row.assessmentId,
    domain: row.domain,
    problem: row.problem,
    etiology: row.etiology,
    signs: row.signs,
    statement: row.statement,
    status: row.status,
    diagnosed_on: row.diagnosedOn,
    resolved_on: row.resolvedOn,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export function serializeIntervention(row: InterventionRow) {
  return {
    id: row.id,
    patient_id: row.patientId,
    diagnosis_id: row.diagnosisId,
    intervention_date: row.interventionDate,
    goals: row.goals,
    goals_structured: row.goalsStructured ?? [],
    energy_kcal: row.energyKcal,
    protein_g: row.proteinG,
    carb_g: row.carbG,
    fat_g: row.fatG,
    fluid_ml: row.fluidMl,
    calculation_notes: row.calculationNotes,
    counselling_notes: row.counsellingNotes,
    meal_plan: row.mealPlan,
    exchanges: row.exchanges,
    education_topics: row.educationTopics,
    feeding_plan: row.feedingPlan,
    referral: row.referral,
    responsible: row.responsible,
    follow_up_plan: row.followUpPlan,
    review_date: row.reviewDate,
    status: row.status,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export function serializeMonitoring(row: MonitoringRecordRow) {
  return {
    id: row.id,
    patient_id: row.patientId,
    intervention_id: row.interventionId,
    observation_date: row.observationDate,
    weight_kg: row.weightKg,
    height_cm: row.heightCm,
    bmi: row.bmi,
    muac_cm: row.muacCm,
    energy_intake_kcal: row.energyIntakeKcal,
    protein_intake_g: row.proteinIntakeG,
    energy_adequacy_percent: row.energyAdequacyPercent,
    protein_adequacy_percent: row.proteinAdequacyPercent,
    clinical_note: row.clinicalNote,
    adverse_events: row.adverseEvents,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export function serializeEvaluation(row: EvaluationRow) {
  return {
    id: row.id,
    patient_id: row.patientId,
    intervention_id: row.interventionId,
    evaluation_date: row.evaluationDate,
    outcome: row.outcome,
    goal_outcomes: row.goalOutcomes ?? [],
    summary: row.summary,
    barriers: row.barriers,
    intervention_changes: row.interventionChanges,
    next_steps: row.nextSteps,
    next_review_date: row.nextReviewDate,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}
