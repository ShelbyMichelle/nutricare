"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Printer,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import FoodPicker from "@/components/foods/FoodPicker";
import NutrientTable from "@/components/foods/NutrientTable";
import PortionInput from "@/components/foods/PortionInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useFoodLibrary } from "@/hooks/useFoodLibrary";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import {
  MEAL_SLOTS,
  RECIPE_PURPOSES,
  byId,
  foodsById,
  mealPlanBreakdown,
  resolvePortion,
  round,
  type FoodRecord,
  type MealPlanItem,
  type RecipeRecord,
  type RetentionFactorRecord,
} from "@/lib/nutrients";
import type { Patient } from "@/lib/patient-types";
import type { CarePlan } from "@/lib/patient-types";
import type { Assessment } from "@/lib/adime-types";
import {
  analyzeUsualDietGaps,
  checkNutrientCaps,
  countUnpricedMealItems,
  currentMarketPriceMwkPerKg,
  estimateMealCostMwk,
  estimateMealNutrientTotals,
  estimateObservedWeightTrajectory,
  estimatePlanWeightTrajectory,
  foodMatchesAllergy,
  foodMatchesAvoidText,
  generateMalawiMealPlan,
  inferLifeStage,
  mealPrepHint,
  scanMealPlanConflicts,
  suggestFoodSubstitutions,
  usualFoodsFromDietaryEntries,
  type CookingSkill,
  type FoodSubstitution,
  type MealPurpose,
  type PathwayRulesInput,
  type UsualFoodRow,
} from "@/lib/meal-plan-recommendations";

const rowKey = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

type MealRow = MealPlanItem & {
  key: string;
  day?: number;
  amount?: string;
  unit?: string;
  servings?: string;
  grams?: number | null;
  error?: string | null;
  suggestions?: FoodSubstitution[];
};

type UsualFoodFormRow = UsualFoodRow & { key: string };

type ConditionPathway = PathwayRulesInput & {
  id: string;
  name: string;
  module_key: string;
  active?: boolean;
  description?: string | null;
};

type ShoppingListEntity = {
  id: string;
  title?: string;
  notes?: string | null;
  items?: Array<{
    name: string;
    total_g: number;
    estimated_cost_mwk?: number | null;
    sources?: string[];
  }>;
};

type MealPlanEntity = {
  id: string;
  title?: string | null;
  patient_id?: string | null;
  purpose?: string | null;
  pathway_id?: string | null;
  day_count?: number | null;
  target_energy_kcal?: number | null;
  target_protein_g?: number | null;
  status?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | Date | null;
  review_note?: string | null;
  notes?: string | null;
  created_by_email?: string | null;
  meals?: Array<Record<string, unknown>>;
};

type MealPlanBuilderProps = {
  planId?: string | null;
  prefill?: {
    recipe?: string;
    patientId?: string;
  };
};

export default function MealPlanBuilder({
  planId,
  prefill,
}: MealPlanBuilderProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isAdmin, role } = useWorkspace();
  const {
    foods,
    portionsByFood,
    recipes,
    retentionFactors,
    isLoading,
  } = useFoodLibrary();
  const foodIndex = foodsById(foods);
  const recipeIndex = byId(recipes);
  const retentionFactorIndex = byId(retentionFactors) as Record<
    string,
    RetentionFactorRecord
  >;

  const planQuery = useQuery({
    queryKey: ["meal-plan", planId],
    enabled: !!planId,
    queryFn: () => api.entities.MealPlan.get(planId!) as Promise<MealPlanEntity>,
  });
  const plan = planQuery.data;

  const patients = useQuery({
    queryKey: ["patients", "picker"],
    queryFn: async () =>
      asArray(
        await api.entities.Patient.list("-created_at", { limit: 100 }),
      ) as Patient[],
  });

  const pathways = useQuery({
    queryKey: ["condition-pathways"],
    queryFn: async () =>
      asArray(
        await api.entities.ConditionPathway.list("name"),
      ) as ConditionPathway[],
  });

  const shoppingList = useQuery({
    queryKey: ["shopping-list", planId],
    enabled: !!planId,
    queryFn: async () => {
      const items = asArray(
        await api.entities.ShoppingList.filter({ meal_plan_id: planId! }),
      ) as ShoppingListEntity[];
      return items[0] ?? null;
    },
  });

  const [loaded, setLoaded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeDay, setActiveDay] = useState(1);
  const [reviewNote, setReviewNote] = useState("");
  const [budgetMwk, setBudgetMwk] = useState("");
  const [maintenanceKcal, setMaintenanceKcal] = useState("");
  const [usualFoods, setUsualFoods] = useState<UsualFoodFormRow[]>([]);
  const [generatorWarnings, setGeneratorWarnings] = useState<string[]>([]);
  const [preferInSeason, setPreferInSeason] = useState(true);
  const [cookingSkill, setCookingSkill] =
    useState<CookingSkill>("intermediate");
  const [form, setForm] = useState({
    title: "",
    patient_id: "",
    purpose: "general",
    pathway_id: "",
    day_count: 1,
    target_energy_kcal: "",
    target_protein_g: "",
    status: "draft",
    notes: "",
    meals: [] as MealRow[],
  });
  const carePlans = useQuery({
    queryKey: ["care-plans", "meal-plan-builder", form.patient_id],
    enabled: !!form.patient_id,
    queryFn: async () =>
      asArray(
        await api.entities.CarePlan.filter(
          { patient_id: form.patient_id },
          { sort: "-created_at", limit: 5 },
        ),
      ) as CarePlan[],
  });
  const patientAssessments = useQuery({
    queryKey: ["assessments", "meal-plan-builder", form.patient_id],
    enabled: !!form.patient_id,
    queryFn: async () =>
      asArray(
        await api.entities.Assessment.filter(
          { patient_id: form.patient_id },
          { sort: "assessment_date", limit: 30 },
        ),
      ) as Assessment[],
  });
  const dietaryAssessments = useQuery({
    queryKey: ["dietary-assessments", "meal-plan-builder", form.patient_id],
    enabled: !!form.patient_id,
    queryFn: async () =>
      asArray(
        await api.entities.DietaryAssessment.filter(
          { patient_id: form.patient_id },
          { sort: "-recall_date", limit: 5 },
        ),
      ) as Array<{
        id: string;
        recall_date?: string;
        entries?: Array<Record<string, unknown>>;
      }>,
  });

  useEffect(() => {
    if (!plan || loaded === plan.id) return;
    setLoaded(plan.id);
    setReviewNote(plan.review_note ?? "");
    setActiveDay(1);
    setForm({
      title: plan.title ?? "",
      patient_id: plan.patient_id ?? "",
      purpose: plan.purpose ?? "general",
      pathway_id: plan.pathway_id ?? "",
      day_count: Math.max(1, Number(plan.day_count) || 1),
      target_energy_kcal:
        plan.target_energy_kcal != null ? String(plan.target_energy_kcal) : "",
      target_protein_g:
        plan.target_protein_g != null ? String(plan.target_protein_g) : "",
      status: plan.status ?? "draft",
      notes: plan.notes ?? "",
      meals: (plan.meals ?? []).map((row) => {
        const item = row as MealPlanItem & {
          amount?: number | string | null;
          unit?: string | null;
        };
        const grams =
          item.grams == null || item.grams === ""
            ? null
            : Number(item.grams);
        return {
          key: rowKey(),
          kind: item.kind,
          id: item.id,
          slot: item.slot,
          day: Number(item.day) > 0 ? Number(item.day) : 1,
          name: item.name,
          food_name: item.food_name,
          grams: Number.isFinite(grams) ? grams : null,
          amount:
            item.amount != null
              ? String(item.amount)
              : item.kind === "food"
                ? String(item.grams ?? "")
                : "",
          unit: item.unit ?? "g",
          servings:
            item.servings != null ? String(item.servings) : undefined,
        } satisfies MealRow;
      }),
    });
  }, [plan, loaded]);

  useEffect(() => {
    if (planId || loaded === "new") return;
    setLoaded("new");
    if (prefill?.recipe && recipeIndex[prefill.recipe]) {
      const recipe = recipeIndex[prefill.recipe];
      setForm((f) => ({
        ...f,
        meals: [
          {
            key: rowKey(),
            slot: "lunch",
            kind: "recipe",
            id: recipe.id,
            name: recipe.name,
            servings: String(recipe.servings ?? 1),
          },
        ],
      }));
    }
    if (prefill?.patientId) {
      setForm((f) => ({ ...f, patient_id: prefill.patientId! }));
    }
  }, [planId, loaded, prefill, recipeIndex]);

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));
  const setValue = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const selectedPatient = (patients.data ?? []).find(
    (p) => p.id === form.patient_id,
  );
  const personalization = useMemo(() => {
    const assessments = [...(patientAssessments.data ?? [])].reverse();
    const withDiet = assessments.find(
      (row) =>
        row.allergies ||
        row.preferences ||
        row.food_availability ||
        row.dietary_restrictions ||
        row.usual_intake ||
        row.medical_diagnosis,
    );
    const allergies = withDiet?.allergies ?? null;
    const preferences = withDiet?.preferences ?? null;
    const foodAvailability = withDiet?.food_availability ?? null;
    const restrictions =
      withDiet?.dietary_restrictions ??
      (selectedPatient?.conditions?.length
        ? `Condition-related: ${selectedPatient.conditions.join(", ")}`
        : null);
    const dislikeMatch = String(preferences ?? "").match(
      /dislikes?\s*[:\-–]\s*([^.;]+)/i,
    );
    const dislikes = dislikeMatch?.[1]?.trim() ?? null;
    const lifeStage = inferLifeStage({
      ageYears: selectedPatient?.age_years,
      gestationalAgeWeeks: selectedPatient?.gestational_age_weeks,
      notes: selectedPatient?.notes,
      preferences,
    });
    const notes: string[] = [];
    if (allergies) notes.push(`Allergies / intolerances: ${allergies}`);
    if (restrictions) notes.push(`Restrictions / conditions: ${restrictions}`);
    if (preferences) notes.push(`Preferences: ${preferences}`);
    if (dislikes) notes.push(`Dislikes: ${dislikes}`);
    if (foodAvailability) notes.push(`Available foods: ${foodAvailability}`);
    if (lifeStage !== "adult") notes.push(`Life stage: ${lifeStage}`);
    if (withDiet?.medical_diagnosis) {
      notes.push(`Medical diagnosis on file: ${withDiet.medical_diagnosis}`);
    }
    return {
      allergies,
      preferences,
      foodAvailability,
      restrictions,
      dislikes,
      lifeStage,
      reviewWarnings: notes,
      avoidText: [allergies, restrictions, dislikes]
        .filter(Boolean)
        .join(", "),
    };
  }, [patientAssessments.data, selectedPatient]);
  const reviewWarnings = personalization.reviewWarnings;

  function addFood(slot: string, food: FoodRecord) {
    if (foodMatchesAllergy(food, personalization.allergies)) {
      toast.error(
        `Cannot add “${food.name}” — it matches a recorded allergy/intolerance.`,
      );
      return;
    }
    if (
      foodMatchesAvoidText(
        food,
        personalization.restrictions,
        personalization.dislikes,
      )
    ) {
      toast.error(
        `“${food.name}” conflicts with recorded restrictions or disliked foods.`,
      );
      return;
    }
    if (food.provenance !== "mafoods_2019") {
      toast.message(
        `“${food.name}” is not an MFCT/MAFOODS entry. Prefer MFCT foods when available.`,
      );
    }
    setForm((f) => ({
      ...f,
      meals: [
        ...f.meals,
        {
          key: rowKey(),
          day: activeDay,
          slot,
          kind: "food",
          id: food.id,
          name: food.name,
          amount: "100",
          unit: "g",
        },
      ],
    }));
  }

  function addRecipe(slot: string, recipeId: string) {
    const recipe = recipeIndex[recipeId];
    if (!recipe) return;
    for (const ingredient of recipe.ingredients ?? []) {
      const food = foodIndex[ingredient.food_id];
      if (food && foodMatchesAllergy(food, personalization.allergies)) {
        toast.error(
          `Cannot add “${recipe.name}” — ingredient “${food.name}” matches a recorded allergy.`,
        );
        return;
      }
    }
    setForm((f) => ({
      ...f,
      meals: [
        ...f.meals,
        {
          key: rowKey(),
          day: activeDay,
          slot,
          kind: "recipe",
          id: recipe.id,
          name: recipe.name,
          servings: "1",
        },
      ],
    }));
  }

  function updateRow(key: string, patch: Partial<MealRow>) {
    setForm((f) => ({
      ...f,
      meals: f.meals.map((row) =>
        row.key === key ? { ...row, ...patch } : row,
      ),
    }));
  }

  function removeRow(key: string) {
    setForm((f) => ({
      ...f,
      meals: f.meals.filter((row) => row.key !== key),
    }));
  }

  const liveRows = form.meals.map((row) => {
    if (row.kind === "recipe") return row;
    const food = foodIndex[row.id];
    const resolved = resolvePortion({
      food,
      portions: portionsByFood[row.id] ?? [],
      amount: row.amount,
      unit: row.unit ?? "g",
    });
    return { ...row, grams: resolved.grams ?? 0, error: resolved.error };
  });

  const activeDayRows = liveRows.filter(
    (row) => (Number(row.day) > 0 ? Number(row.day) : 1) === activeDay,
  );
  const dayBreakdown = useMemo(
    () =>
      mealPlanBreakdown(
        { meals: activeDayRows },
        foodIndex,
        recipeIndex,
        retentionFactorIndex,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form.meals, activeDay, foodIndex, recipeIndex, retentionFactorIndex, portionsByFood],
  );

  const dayEnergy = dayBreakdown.day.values.energy_kcal;
  const dayProtein = dayBreakdown.day.values.protein_g;
  const energyPercent =
    dayEnergy != null && Number(form.target_energy_kcal) > 0
      ? (dayEnergy / Number(form.target_energy_kcal)) * 100
      : null;
  const foodCostLines = liveRows
    .map((row) => ({
      id: row.id,
      kind: row.kind,
      grams: Number(row.grams) || 0,
      servings: row.servings,
    }));
  const estimatedCost = estimateMealCostMwk(foodCostLines, foods, recipes);
  const unpricedCount = countUnpricedMealItems(foodCostLines, foods, recipes);
  const weightTrajectory = estimateObservedWeightTrajectory(
    patientAssessments.data ?? [],
  );
  const gapReport = useMemo(
    () =>
      analyzeUsualDietGaps({
        usualFoods: usualFoods.map(({ food_id, grams, food_name }) => ({
          food_id,
          grams,
          food_name,
        })),
        foods,
        targets: {
          energy_kcal:
            Number(form.target_energy_kcal) > 0
              ? Number(form.target_energy_kcal)
              : null,
          protein_g:
            Number(form.target_protein_g) > 0
              ? Number(form.target_protein_g)
              : null,
        },
      }),
    [usualFoods, foods, form.target_energy_kcal, form.target_protein_g],
  );
  const deficitKeys = gapReport.deficits.map((gap) => gap.key);
  const latestAssessment = [...(patientAssessments.data ?? [])]
    .reverse()
    .find((row) => Number(row.weight_kg) > 0);
  const planWeightTrajectory = estimatePlanWeightTrajectory({
    currentWeightKg: Number(latestAssessment?.weight_kg) || 0,
    maintenanceKcal: Number(maintenanceKcal) > 0 ? Number(maintenanceKcal) : 0,
    plannedDailyKcal:
      dayEnergy != null && dayEnergy > 0
        ? dayEnergy
        : Number(form.target_energy_kcal) || 0,
  });
  const selectedPathway = (pathways.data ?? []).find(
    (item) => item.id === form.pathway_id,
  );

  const planTotals = useMemo(
    () => estimateMealNutrientTotals(liveRows, foods, recipes),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form.meals, foods, recipes, portionsByFood],
  );
  const dayDivisor = Math.max(1, form.day_count || 1);
  const averageDailyTotals = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(planTotals).map(([key, value]) => [
          key,
          value / dayDivisor,
        ]),
      ),
    [planTotals, dayDivisor],
  );
  const capBreaches = checkNutrientCaps(
    averageDailyTotals,
    selectedPathway?.nutrient_caps,
  );

  const planConflicts = useMemo(
    () =>
      scanMealPlanConflicts({
        meals: liveRows,
        foods,
        recipes,
        allergies: personalization.allergies,
        restrictions: personalization.restrictions,
        dislikes: personalization.dislikes,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      form.meals,
      foods,
      recipes,
      personalization.allergies,
      personalization.restrictions,
      personalization.dislikes,
      portionsByFood,
    ],
  );
  const allergyConflicts = planConflicts.filter((c) => c.reason === "allergy");
  const missingMfctConflicts = planConflicts.filter(
    (c) => c.reason === "non_mfct",
  );

  const isAuthor =
    !plan?.created_by_email ||
    plan.created_by_email.toLowerCase() ===
      String(user?.email ?? "").toLowerCase();
  const canReview =
    !!planId &&
    form.status === "pending_review" &&
    !isAuthor &&
    (isAdmin || role === "clinic_admin");

  function substitutionArgs(food: FoodRecord, grams?: number | null) {
    const otherTotals = estimateMealNutrientTotals(
      liveRows.filter((row) => row.id !== food.id || row.kind === "recipe"),
      foods,
      recipes,
    );
    return {
      food,
      foods,
      purpose: form.purpose as MealPurpose,
      requirePrice: Number(budgetMwk) > 0,
      deficitKeys,
      pathway: selectedPathway ?? null,
      allergies: personalization.allergies,
      restrictions: personalization.restrictions,
      dislikes: personalization.dislikes,
      preferences: personalization.preferences,
      foodAvailability: personalization.foodAvailability,
      preferInSeason,
      lifeStage: personalization.lifeStage,
      cookingSkill,
      otherTotals,
      portionGrams: grams ?? 100,
    };
  }

  async function requestMissingFood(query: string) {
    try {
      await api.entities.DataRequest.create({
        type: "mfct_food_addition",
        message: `Missing food for meal planner (request authorised MFCT addition or labelled alternative): “${query}”. Patient: ${selectedPatient?.full_name ?? "unlinked"}.`,
      });
      toast.success(
        "Missing-food request submitted for authorised MFCT database addition.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not submit the missing-food request",
      );
    }
  }

  function replaceMealSlot(slot: string) {
    const target = Number(form.target_energy_kcal);
    if (!Number.isFinite(target) || target < 500) {
      toast.error("Enter the patient's reviewed daily energy target first.");
      return;
    }
    const dayCount = selectedPathway?.day_count ?? form.day_count ?? 1;
    const result = generateMalawiMealPlan({
      foods,
      purpose: form.purpose as MealPurpose,
      targetEnergyKcal: target,
      targetProteinG:
        Number(form.target_protein_g) > 0
          ? Number(form.target_protein_g)
          : null,
      budgetMwk: budgetMwk === "" ? null : Number(budgetMwk),
      deficitKeys,
      pathway: selectedPathway
        ? { ...selectedPathway, day_count: dayCount }
        : { day_count: dayCount },
      allergies: personalization.allergies,
      restrictions: personalization.restrictions,
      dislikes: personalization.dislikes,
      preferences: personalization.preferences,
      foodAvailability: personalization.foodAvailability,
      preferInSeason,
      lifeStage: personalization.lifeStage,
      cookingSkill,
      dayCount,
      days: [activeDay],
      slots: [slot],
      excludeFoodIds: activeDayRows
        .filter((row) => row.slot === slot && row.kind !== "recipe")
        .map((row) => row.id),
    });
    if (!result.meals.length) {
      toast.error(result.warnings[0] ?? "Could not regenerate this meal.");
      return;
    }
    setForm((current) => ({
      ...current,
      meals: [
        ...current.meals.filter(
          (row) =>
            !(
              (Number(row.day) > 0 ? Number(row.day) : 1) === activeDay &&
              row.slot === slot
            ),
        ),
        ...result.meals.map((meal) => {
          const food = foodIndex[meal.id];
          const row: MealRow = {
            day: meal.day ?? activeDay,
            slot: meal.slot,
            kind: "food",
            id: meal.id,
            name: meal.name,
            key: rowKey(),
            amount: String(meal.grams),
            unit: "g",
            grams: meal.grams,
          };
          return food
            ? {
                ...row,
                suggestions: suggestFoodSubstitutions(
                  substitutionArgs(food, meal.grams),
                ),
              }
            : row;
        }),
      ],
    }));
    setGeneratorWarnings((current) => [
      ...current.filter((note) => !note.startsWith(`Day ${activeDay}:`)),
      ...result.warnings,
    ]);
    toast.success(`Replaced ${slot} for day ${activeDay}. Totals recalculated.`);
  }

  function addUsualFood(food: FoodRecord) {
    setUsualFoods((current) => [
      ...current,
      {
        key: rowKey(),
        food_id: food.id,
        food_name: food.name,
        grams: 100,
      },
    ]);
  }

  function loadUsualFromAssessment() {
    if (!form.patient_id) {
      toast.error("Link a patient first to load a dietary assessment.");
      return;
    }
    const latest = dietaryAssessments.data?.[0];
    const rows = usualFoodsFromDietaryEntries(latest?.entries ?? []);
    if (!rows.length) {
      toast.error(
        "No weighed food lines found on the latest dietary assessment.",
      );
      return;
    }
    setUsualFoods(
      rows.map((row) => ({
        ...row,
        key: rowKey(),
      })),
    );
    toast.success(
      `Loaded ${rows.length} usual food${rows.length === 1 ? "" : "s"} from the latest dietary assessment.`,
    );
  }

  function generatePlan() {
    const target = Number(form.target_energy_kcal);
    if (!Number.isFinite(target) || target < 500) {
      toast.error("Enter the patient's reviewed daily energy target first.");
      return;
    }
    const dayCount = selectedPathway?.day_count ?? form.day_count ?? 1;
    const result = generateMalawiMealPlan({
      foods,
      purpose: form.purpose as MealPurpose,
      targetEnergyKcal: target,
      targetProteinG:
        Number(form.target_protein_g) > 0
          ? Number(form.target_protein_g)
          : null,
      budgetMwk: budgetMwk === "" ? null : Number(budgetMwk),
      deficitKeys,
      pathway: selectedPathway
        ? { ...selectedPathway, day_count: dayCount }
        : { day_count: dayCount },
      allergies: personalization.allergies,
      restrictions: personalization.restrictions,
      dislikes: personalization.dislikes,
      preferences: personalization.preferences,
      foodAvailability: personalization.foodAvailability,
      preferInSeason,
      lifeStage: personalization.lifeStage,
      cookingSkill,
      dayCount,
    });
    if (!result.meals.length) {
      setGeneratorWarnings([...result.warnings, ...reviewWarnings]);
      toast.error("There is not enough food data to generate a plan yet.");
      return;
    }
    const usualSummary = usualFoods.length
      ? `Usual diet reviewed: ${usualFoods.length} food line${usualFoods.length === 1 ? "" : "s"}; ${gapReport.deficits.length} nutrient target${gapReport.deficits.length === 1 ? "" : "s"} below 80%.`
      : null;
    const personalSummary = reviewWarnings.length
      ? `Personalisation applied from patient record (${personalization.lifeStage}).`
      : null;
    setActiveDay(1);
    setForm((current) => ({
      ...current,
      day_count: dayCount,
      title:
        current.title ||
        `Suggested ${form.purpose.replaceAll("_", " ")} plan`,
      notes: [current.notes, usualSummary, personalSummary]
        .filter(Boolean)
        .join("\n"),
      meals: result.meals.map((meal) => {
        const food = foodIndex[meal.id];
        const row: MealRow = {
          ...meal,
          day: meal.day ?? 1,
          key: rowKey(),
          amount: String(meal.grams),
          unit: "g",
          servings: undefined,
        };
        return food
          ? {
              ...row,
              suggestions: suggestFoodSubstitutions(
                substitutionArgs(food, meal.grams),
              ),
            }
          : row;
      }),
    }));
    setGeneratorWarnings([...result.warnings, ...reviewWarnings]);
    toast.success(
      `Suggested ${dayCount}-day plan created. Review, edit and approve before sharing.`,
    );
  }

  function applyCarePlanTargets() {
    const carePlan = carePlans.data?.[0];
    if (!carePlan) return;
    setForm((current) => ({
      ...current,
      target_energy_kcal:
        carePlan.energy_target_kcal != null ? String(carePlan.energy_target_kcal) : current.target_energy_kcal,
      target_protein_g:
        carePlan.protein_target_g != null ? String(carePlan.protein_target_g) : current.target_protein_g,
    }));
    toast.success("Targets copied from the patient's care plan");
  }

  async function save() {
    if (!form.title.trim()) {
      toast.error("Give the plan a title.");
      return;
    }
    if (!form.meals.length) {
      toast.error("Add at least one item to the plan.");
      return;
    }
    if (capBreaches.some((breach) => breach.kind === "above_max")) {
      toast.error(
        "Pathway hard caps are exceeded. Adjust foods before saving for review.",
      );
      return;
    }
    if (allergyConflicts.length) {
      toast.error(
        "This plan still includes foods that match recorded allergies. Remove them before saving.",
      );
      return;
    }
    setBusy(true);
    try {
      const patient = (patients.data ?? []).find(
        (p) => p.id === form.patient_id,
      );
      const payload = {
        title: form.title.trim(),
        patient_id: form.patient_id || undefined,
        patient_name: patient?.full_name,
        purpose: form.purpose,
        pathway_id: form.pathway_id || null,
        day_count: form.day_count || 1,
        target_energy_kcal:
          form.target_energy_kcal === ""
            ? undefined
            : Number(form.target_energy_kcal),
        target_protein_g:
          form.target_protein_g === ""
            ? undefined
            : Number(form.target_protein_g),
        notes: form.notes || undefined,
        meals: liveRows.map((row) =>
          row.kind === "recipe"
            ? {
                day: Number(row.day) > 0 ? Number(row.day) : 1,
                slot: row.slot,
                kind: "recipe",
                id: row.id,
                name: row.name,
                servings: Number(row.servings) || 1,
              }
            : {
                day: Number(row.day) > 0 ? Number(row.day) : 1,
                slot: row.slot,
                kind: "food",
                id: row.id,
                name: row.name,
                amount: Number(row.amount) || 0,
                unit: row.unit,
                grams: row.grams ?? null,
              },
        ),
      };
      if (planId) {
        await api.entities.MealPlan.update(planId, payload);
        queryClient.invalidateQueries({ queryKey: ["meal-plan", planId] });
        toast.success("Meal plan updated");
      } else {
        const created = (await api.entities.MealPlan.create(
          payload,
        )) as MealPlanEntity;
        queryClient.invalidateQueries({ queryKey: ["meal-plans"] });
        toast.success("Meal plan saved");
        router.replace(`/meal-plans/${created.id}`);
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["meal-plans"] });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save the plan",
      );
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(
    status: string,
    options?: { note?: string },
  ) {
    if (!planId) {
      toast.error("Save the plan before changing status.");
      return;
    }
    if (
      status === "pending_review" &&
      capBreaches.some((breach) => breach.kind === "above_max")
    ) {
      toast.error("Resolve pathway hard-cap breaches before submitting.");
      return;
    }
    if (
      (status === "pending_review" ||
        status === "approved" ||
        status === "shared") &&
      allergyConflicts.length
    ) {
      toast.error(
        "Remove allergen-conflicting foods before review, approval or sharing.",
      );
      return;
    }
    if (status === "shared" && !form.patient_id) {
      toast.error("Link a patient before sharing the plan to their record.");
      return;
    }
    if (status === "shared" && form.status !== "approved") {
      toast.error("Approve the plan before sharing it with the patient.");
      return;
    }
    setBusy(true);
    try {
      await api.entities.MealPlan.update(planId, {
        status,
        ...(options?.note !== undefined ? { review_note: options.note } : {}),
      });
      setForm((current) => ({ ...current, status }));
      void queryClient.invalidateQueries({ queryKey: ["meal-plan", planId] });
      void queryClient.invalidateQueries({ queryKey: ["meal-plans"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
      toast.success(
        status === "pending_review"
          ? "Submitted for clinical review"
          : status === "approved"
            ? "Plan approved — you can now share it"
            : status === "rejected"
              ? "Plan rejected"
              : status === "shared"
                ? "Plan shared to the patient record"
                : "Status updated",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update status",
      );
    } finally {
      setBusy(false);
    }
  }

  async function regenerateShoppingList() {
    if (!planId) {
      toast.error("Save the plan before generating a shopping list.");
      return;
    }
    setBusy(true);
    try {
      await api.entities.ShoppingList.create({ meal_plan_id: planId });
      void queryClient.invalidateQueries({ queryKey: ["shopping-list", planId] });
      toast.success("Shopping list updated");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not build the shopping list",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!planId || !window.confirm("Delete this meal plan?")) return;
    setBusy(true);
    try {
      await api.entities.MealPlan.delete(planId);
      queryClient.invalidateQueries({ queryKey: ["meal-plans"] });
      toast.success("Meal plan deleted");
      router.push("/meal-plans");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete the plan",
      );
    } finally {
      setBusy(false);
    }
  }

  if (planId && planQuery.isLoading) {
    return <div className="surface h-56 animate-pulse" />;
  }
  if (planId && !planQuery.isLoading && !plan) {
    return (
      <div className="surface px-5 py-12 text-center text-[13px]">
        This meal plan is not available.{" "}
        <Link
          href="/meal-plans"
          className="font-semibold text-primary underline-offset-2 hover:underline"
        >
          Back to meal plans
        </Link>
      </div>
    );
  }
  if (isLoading) return <div className="surface h-56 animate-pulse" />;

  return (
    <div className="space-y-4">
      <Link
        href="/meal-plans"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Meal plans
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="label-xs">Meal planner</p>
          <h1 className="mt-1 text-[22px] font-semibold leading-tight sm:text-[26px]">
            {form.title || "New meal plan"}
          </h1>
        </div>
        <div className="flex gap-1.5 print:hidden">
          {planId && form.patient_id ? (
            <Button size="sm" variant="outline" asChild>
              <Link
                href={`/patients/${form.patient_id}/report?sections=meal_plan`}
              >
                <Printer className="h-3.5 w-3.5" /> Print plan
              </Link>
            </Button>
          ) : planId ? (
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" /> Print plan
            </Button>
          ) : null}
          <Button size="sm" onClick={save} disabled={busy}>
            <Save className="h-3.5 w-3.5" /> {busy ? "Saving…" : "Save"}
          </Button>
          {planId ? (
            <Button size="sm" variant="ghost" onClick={remove} disabled={busy}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          ) : null}
        </div>
      </header>

      <section className="surface grid gap-2.5 p-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label>Plan title</Label>
          <Input
            className="soft-input"
            value={form.title}
            onChange={set("title")}
            placeholder="e.g. Day plan for weight gain, week 1"
          />
        </div>
        <div className="space-y-1">
          <Label>Patient (optional)</Label>
          <Select
            value={form.patient_id || "none"}
            onValueChange={(v) =>
              setValue("patient_id")(v === "none" ? "" : v)
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue placeholder="No patient linked" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No patient linked</SelectItem>
              {(patients.data ?? []).map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {form.patient_id && carePlans.data?.length ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-1 w-full"
              onClick={applyCarePlanTargets}
            >
              Use reviewed care-plan targets
            </Button>
          ) : null}
        </div>
        <div className="space-y-1">
          <Label>Purpose</Label>
          <Select value={form.purpose} onValueChange={setValue("purpose")}>
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RECIPE_PURPOSES.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Condition pathway</Label>
          <Select
            value={form.pathway_id || "none"}
            onValueChange={(value) => {
              const pathway =
                value === "none"
                  ? null
                  : (pathways.data ?? []).find((item) => item.id === value);
              setForm((current) => ({
                ...current,
                pathway_id: value === "none" ? "" : value,
                day_count: pathway?.day_count ?? current.day_count ?? 1,
              }));
              setActiveDay(1);
            }}
          >
            <SelectTrigger className="soft-input">
              <SelectValue placeholder="Optional pathway rules" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No pathway</SelectItem>
              {(pathways.data ?? []).map((pathway) => (
                <SelectItem key={pathway.id} value={pathway.id}>
                  {pathway.name}
                  {pathway.day_count && pathway.day_count > 1
                    ? ` · ${pathway.day_count} days`
                    : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedPathway?.description ? (
            <p className="text-[11px] text-muted-foreground">
              {selectedPathway.description}
            </p>
          ) : null}
        </div>
        <div className="space-y-1">
          <Label>Energy target (kcal)</Label>
          <Input
            type="number"
            className="soft-input"
            value={form.target_energy_kcal}
            onChange={set("target_energy_kcal")}
            placeholder="From the care plan"
          />
        </div>
        <div className="space-y-1">
          <Label>Protein target (g)</Label>
          <Input
            type="number"
            className="soft-input"
            value={form.target_protein_g}
            onChange={set("target_protein_g")}
          />
        </div>
        <div className="space-y-1">
          <Label>Daily food budget (MWK, optional)</Label>
          <Input
            type="number"
            min="0"
            className="soft-input"
            value={budgetMwk}
            onChange={(e) => setBudgetMwk(e.target.value)}
            placeholder="Uses current local prices when available"
          />
        </div>
        <div className="space-y-1">
          <Label>Maintenance energy (kcal/day)</Label>
          <Input
            type="number"
            min="0"
            className="soft-input"
            value={maintenanceKcal}
            onChange={(e) => setMaintenanceKcal(e.target.value)}
            placeholder="For plan-based weight estimate"
          />
        </div>
        <div className="space-y-1">
          <Label>Plan length (days)</Label>
          <Select
            value={String(form.day_count || 1)}
            onValueChange={(value) => {
              const days = Math.min(7, Math.max(1, Number(value) || 1));
              setForm((current) => ({ ...current, day_count: days }));
              setActiveDay((day) => Math.min(day, days));
            }}
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[1, 2, 3, 4, 5, 6, 7].map((days) => (
                <SelectItem key={days} value={String(days)}>
                  {days === 1 ? "1 day" : `${days}-day week slice`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <label className="flex w-full items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-[12px]">
            <input
              type="checkbox"
              className="h-3.5 w-3.5"
              checked={preferInSeason}
              onChange={(e) => setPreferInSeason(e.target.checked)}
            />
            Prefer local/seasonal foods when seasonality is recorded
          </label>
        </div>
        <div className="space-y-1">
          <Label>Cooking skill (EatLove-style)</Label>
          <Select
            value={cookingSkill}
            onValueChange={(value) => setCookingSkill(value as CookingSkill)}
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="beginner">
                Beginner — simple boiled/steamed/raw prep
              </SelectItem>
              <SelectItem value="intermediate">Intermediate</SelectItem>
              <SelectItem value="advanced">
                Advanced — richer prep methods OK
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end sm:col-span-2">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={generatePlan}
          >
            <Sparkles className="h-3.5 w-3.5" /> Generate personalised MFCT plan
          </Button>
        </div>
        {form.patient_id && reviewWarnings.length ? (
          <div className="rounded-xl border border-border/70 bg-muted/40 p-3 text-[11.5px] sm:col-span-2">
            <p className="font-semibold">Personalisation inputs on file</p>
            <ul className="mt-1 space-y-0.5 text-muted-foreground">
              {reviewWarnings.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        ) : form.patient_id ? (
          <p className="text-[11.5px] text-muted-foreground sm:col-span-2">
            Link assessments with allergies, restrictions, preferences and food
            availability so generation can personalise from the patient record.
          </p>
        ) : null}

        <div className="space-y-2.5 rounded-xl border border-border/70 p-3 sm:col-span-2">
          <div>
            <p className="text-[13px] font-semibold">Malawi Meal Intelligence</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Enter usual foods, review nutrient gaps against targets, then
              generate a budget-aware day plan from the MAFOODS library.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {form.patient_id ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={loadUsualFromAssessment}
                disabled={dietaryAssessments.isLoading}
              >
                Load from latest dietary assessment
              </Button>
            ) : null}
          </div>
          <FoodPicker
            foods={foods}
            onSelect={addUsualFood}
            preferMafoods
            avoidText={personalization.avoidText}
            onNoMatch={(query) => void requestMissingFood(query)}
            placeholder="Add a usual food (name, local name or MAFOODS code)"
          />
          {usualFoods.length ? (
            <ul className="space-y-1.5">
              {usualFoods.map((row) => (
                <li
                  key={row.key}
                  className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 px-2 py-1.5 text-[12px]"
                >
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {row.food_name || foodIndex[row.food_id]?.name || "Food"}
                  </span>
                  <Input
                    type="number"
                    min="1"
                    className="h-8 w-20 rounded-lg"
                    value={String(row.grams)}
                    onChange={(e) =>
                      setUsualFoods((current) =>
                        current.map((item) =>
                          item.key === row.key
                            ? {
                                ...item,
                                grams: Number(e.target.value) || 0,
                              }
                            : item,
                        ),
                      )
                    }
                  />
                  <span className="text-[11px] text-muted-foreground">g</span>
                  <button
                    type="button"
                    className="rounded p-1 text-muted-foreground hover:bg-accent"
                    onClick={() =>
                      setUsualFoods((current) =>
                        current.filter((item) => item.key !== row.key),
                      )
                    }
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11.5px] text-muted-foreground">
              No usual foods yet. Link a patient to preload the latest dietary
              assessment, or add foods manually.
            </p>
          )}
          {gapReport.gaps.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {gapReport.gaps.map((gap) => (
                <div
                  key={gap.key}
                  className="rounded-lg border border-border/60 px-2.5 py-2 text-[11.5px]"
                >
                  <p className="font-semibold">
                    {gap.label}{" "}
                    <span className="font-normal text-muted-foreground">
                      ({gap.status})
                    </span>
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Intake{" "}
                    {gap.intake == null
                      ? "not calculable"
                      : `${gap.intake} ${gap.unit}`}
                    {" · "}
                    Target {gap.target} {gap.unit}
                    {gap.percent != null ? ` · ${gap.percent}%` : ""}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
          {gapReport.notes.length ? (
            <ul className="space-y-1 text-[11px] text-muted-foreground">
              {gapReport.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}
        </div>

        <p className="text-[11px] text-muted-foreground sm:col-span-2">
          Suggestions use the Malawian Food Composition Table (MFCT/MAFOODS) as
          the default food source, together with usual-diet gaps and the
          selected purpose. Budget matching needs a sourced, recent local
          price; check portions and nutrient totals before sharing.
        </p>
        {generatorWarnings.length > 0 ? (
          <ul className="space-y-1 rounded-xl bg-amber-50 p-3 text-[11.5px] text-amber-900 sm:col-span-2">
            {generatorWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : null}
        {planConflicts.length > 0 ? (
          <ul className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11.5px] text-rose-950 sm:col-span-2">
            {planConflicts.slice(0, 8).map((conflict) => (
              <li key={`${conflict.reason}-${conflict.foodId}-${conflict.foodName}`}>
                <span className="font-semibold capitalize">
                  {conflict.reason.replaceAll("_", " ")}:
                </span>{" "}
                {conflict.foodName} — {conflict.detail}
              </li>
            ))}
            {missingMfctConflicts.length ? (
              <li>
                Prefer MFCT/MAFOODS entries. Use the food search “Request MFCT
                addition” action for missing local foods.
              </li>
            ) : null}
          </ul>
        ) : null}
        {foodCostLines.length > 0 ? (
          <div className="rounded-xl bg-muted/50 p-3 text-[11.5px] sm:col-span-2">
            <span className="font-semibold">Estimated food cost: </span>
            {estimatedCost == null
              ? "No local prices recorded"
              : `MWK ${estimatedCost.toLocaleString("en-US")}`}
            {unpricedCount > 0
              ? ` · ${unpricedCount} item${unpricedCount === 1 ? "" : "s"} missing price data`
              : " · based on recorded local prices"}
          </div>
        ) : null}
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
          <div className="rounded-xl border border-border p-3 text-[11.5px]">
            <p className="font-semibold">Observed weight trajectory</p>
            {form.patient_id && weightTrajectory ? (
              <>
                <p className="mt-1 text-muted-foreground">
                  Current recorded: {round(weightTrajectory.latestWeightKg, 1)}{" "}
                  kg · recent pace{" "}
                  {weightTrajectory.kgPerWeek >= 0 ? "+" : ""}
                  {round(weightTrajectory.kgPerWeek, 2)} kg/week.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {weightTrajectory.weeks.map((projection) => (
                    <span
                      key={projection.weeks}
                      className="rounded-lg bg-muted px-2 py-1"
                    >
                      {projection.weeks} weeks: {round(projection.weightKg, 1)}{" "}
                      kg
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-muted-foreground">
                  Continuation of recorded measurements only; not a prediction
                  of this meal plan.
                </p>
              </>
            ) : (
              <p className="mt-1 text-muted-foreground">
                Link a patient and add at least two dated weights spanning one
                week or more.
              </p>
            )}
          </div>
          <div className="rounded-xl border border-border p-3 text-[11.5px]">
            <p className="font-semibold">Plan-based weight estimate</p>
            {planWeightTrajectory ? (
              <>
                <p className="mt-1 text-muted-foreground">
                  Daily energy delta{" "}
                  {planWeightTrajectory.dailyEnergyDeltaKcal >= 0 ? "+" : ""}
                  {planWeightTrajectory.dailyEnergyDeltaKcal} kcal · pace{" "}
                  {planWeightTrajectory.kgPerWeek >= 0 ? "+" : ""}
                  {round(planWeightTrajectory.kgPerWeek, 2)} kg/week.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {planWeightTrajectory.weeks.map((projection) => (
                    <span
                      key={projection.weeks}
                      className="rounded-lg bg-muted px-2 py-1"
                    >
                      {projection.weeks} weeks: {round(projection.weightKg, 1)}{" "}
                      kg
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-muted-foreground">
                  {planWeightTrajectory.conversionNote}{" "}
                  {planWeightTrajectory.disclaimer}
                </p>
              </>
            ) : (
              <p className="mt-1 text-muted-foreground">
                Enter current weight (via patient assessments), maintenance
                kcal, and a planned energy total to show an illustrative
                estimate.
              </p>
            )}
          </div>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label>Clinical status</Label>
          <p className="text-[12.5px] font-semibold capitalize">
            {(form.status || "draft").replaceAll("_", " ")}
            {plan?.reviewed_by
              ? ` · reviewed by ${plan.reviewed_by}`
              : ""}
          </p>
          {plan?.review_note ? (
            <p className="text-[11.5px] text-muted-foreground">
              Review note: {plan.review_note}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            {isAuthor && form.status === "draft" ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void changeStatus("pending_review")}
              >
                Submit for review
              </Button>
            ) : null}
            {isAuthor && form.status === "rejected" ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void changeStatus("draft")}
              >
                Return to draft
              </Button>
            ) : null}
            {isAuthor && form.status === "approved" ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void changeStatus("shared")}
              >
                Share with patient
              </Button>
            ) : null}
            {isAuthor &&
            ["draft", "approved", "shared", "rejected"].includes(
              form.status,
            ) ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void changeStatus("archived")}
              >
                Archive
              </Button>
            ) : null}
            {canReview ? (
              <>
                <Input
                  className="h-8 max-w-xs text-[12px]"
                  placeholder="Review note"
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                />
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void changeStatus("approved", { note: reviewNote })
                  }
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void changeStatus("rejected", {
                      note: reviewNote || "Needs revision",
                    })
                  }
                >
                  Reject
                </Button>
              </>
            ) : null}
          </div>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Notes</Label>
          <Textarea
            className="min-h-[56px]"
            value={form.notes}
            onChange={set("notes")}
            placeholder="Advice, substitutions, clinical context"
          />
        </div>
      </section>

      <section className="surface space-y-3 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[14px] font-semibold">
            Day {activeDay}
            {form.day_count > 1 ? ` of ${form.day_count}` : ""}
          </h2>
          <span className="text-[11px] text-muted-foreground">
            Energy{" "}
            {dayEnergy == null
              ? "not calculable"
              : `${round(dayEnergy, 0)} kcal`}
            {energyPercent != null
              ? ` · ${round(energyPercent, 0)}% of daily target`
              : ""}
          </span>
        </div>
        {form.day_count > 1 ? (
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: form.day_count }, (_, index) => index + 1).map(
              (day) => (
                <Button
                  key={day}
                  type="button"
                  size="sm"
                  variant={activeDay === day ? "default" : "outline"}
                  className="h-7 px-2.5"
                  onClick={() => setActiveDay(day)}
                >
                  Day {day}
                </Button>
              ),
            )}
          </div>
        ) : null}
        {capBreaches.length ? (
          <ul className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11.5px] text-rose-900">
            {capBreaches.map((breach) => (
              <li key={`${breach.key}-${breach.kind}`}>
                {breach.kind === "above_max"
                  ? `${breach.label}: ${round(breach.value, 0)} exceeds max ${breach.max}`
                  : `${breach.label}: ${round(breach.value, 0)} below min ${breach.min}`}
              </li>
            ))}
          </ul>
        ) : selectedPathway ? (
          <p className="text-[11.5px] text-muted-foreground">
            Average daily totals are within pathway hard caps.
          </p>
        ) : null}

        {MEAL_SLOTS.map((slot) => {
          const slotTotals = dayBreakdown.slots.find(
            (s) => s.value === slot.value,
          )?.totals;
          const items = activeDayRows.filter((row) => row.slot === slot.value);
          return (
            <div
              key={slot.value}
              className="rounded-xl border border-border/70 p-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[13px] font-semibold">{slot.label}</p>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">
                    {slotTotals?.values.energy_kcal == null
                      ? "energy not calculable"
                      : `${round(slotTotals.values.energy_kcal, 0)} kcal`}
                    {slotTotals?.values.protein_g != null
                      ? ` · ${round(slotTotals.values.protein_g, 1)} g protein`
                      : ""}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[10.5px]"
                    disabled={
                      !(Number(form.target_energy_kcal) >= 500) || busy
                    }
                    onClick={() => replaceMealSlot(slot.value)}
                  >
                    Replace meal
                  </Button>
                </div>
              </div>

              {items.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {items.map((row) => {
                    const food = row.kind === "food" ? foodIndex[row.id] : null;
                    const recipe =
                      row.kind === "recipe" ? recipeIndex[row.id] : null;
                    const prep = mealPrepHint({ food, recipe });
                    const rowConflict = planConflicts.find(
                      (conflict) => conflict.mealKey === row.key,
                    );
                    const ingredientLines =
                      recipe?.ingredients?.map((ingredient) => {
                        const grams = Number(ingredient.grams) || 0;
                        const scale =
                          (Number(row.servings) || 1) /
                          (Number(recipe.servings) || 1);
                        return `${ingredient.food_name ?? "Ingredient"} · ${round(grams * scale, 0)} g`;
                      }) ?? [];
                    return (
                      <li key={row.key} className="rounded-lg bg-muted/40 p-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[12.5px] font-medium">
                            {row.name}
                            <span className="ml-1.5 text-[10.5px] font-normal text-muted-foreground">
                              {row.kind === "recipe" ? "recipe" : "food"}
                              {food?.provenance === "mafoods_2019"
                                ? " · MFCT"
                                : food
                                  ? " · non-MFCT"
                                  : ""}
                            </span>
                          </p>
                          <button
                            type="button"
                            onClick={() => removeRow(row.key)}
                            className="rounded p-1 text-muted-foreground hover:bg-accent"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {rowConflict ? (
                          <p className="mt-1 text-[10.5px] font-medium text-rose-700">
                            {rowConflict.detail}
                          </p>
                        ) : null}
                        {row.kind === "recipe" ? (
                          <div className="mt-1 flex items-center gap-2">
                            <Input
                              type="number"
                              min="0"
                              step="0.5"
                              className="h-9 w-20 rounded-lg"
                              value={row.servings ?? "1"}
                              onChange={(e) =>
                                updateRow(row.key, {
                                  servings: e.target.value,
                                })
                              }
                            />
                            <span className="text-[11px] text-muted-foreground">
                              servings of the recipe
                            </span>
                          </div>
                        ) : (
                          <PortionInput
                            className="mt-1"
                            food={foodIndex[row.id]}
                            portions={portionsByFood[row.id] ?? []}
                            amount={row.amount ?? ""}
                            unit={row.unit ?? "g"}
                            onAmount={(v) => updateRow(row.key, { amount: v })}
                            onUnit={(v) => updateRow(row.key, { unit: v })}
                          />
                        )}
                        {ingredientLines.length ? (
                          <ul className="mt-1.5 space-y-0.5 text-[10.5px] text-muted-foreground">
                            {ingredientLines.map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                          </ul>
                        ) : null}
                        {prep ? (
                          <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted-foreground">
                            Prep: {prep}
                          </p>
                        ) : null}
                        {row.kind !== "recipe" ? (
                          <div className="mt-2 space-y-1.5">
                            {!row.suggestions?.length ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-[10.5px]"
                                onClick={() => {
                                  const current = foodIndex[row.id];
                                  if (!current) return;
                                  updateRow(row.key, {
                                    suggestions: suggestFoodSubstitutions(
                                      substitutionArgs(current, row.grams),
                                    ),
                                  });
                                }}
                              >
                                Suggest swaps
                              </Button>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10.5px] text-muted-foreground">
                                  Allergy-aware energy-matched swaps:
                                </span>
                                {row.suggestions.map((alternative) => (
                                  <Button
                                    key={alternative.food.id}
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 rounded-lg px-2 text-[10.5px]"
                                    onClick={() => {
                                      const grams =
                                        alternative.suggestedGrams ??
                                        row.grams ??
                                        100;
                                      updateRow(row.key, {
                                        id: alternative.food.id,
                                        name: alternative.food.name,
                                        amount: String(grams),
                                        unit: "g",
                                        grams,
                                        suggestions: suggestFoodSubstitutions(
                                          substitutionArgs(
                                            alternative.food,
                                            grams,
                                          ),
                                        ),
                                      });
                                    }}
                                  >
                                    {alternative.food.name}
                                    {alternative.reasons.length
                                      ? ` · ${alternative.reasons.join(", ")}`
                                      : ""}
                                    {Number(budgetMwk) > 0 &&
                                    currentMarketPriceMwkPerKg(
                                      alternative.food,
                                    ) != null
                                      ? ` · ${Math.round(currentMarketPriceMwkPerKg(alternative.food)!)} MWK/kg`
                                      : ""}
                                  </Button>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              {slotTotals &&
              (slotTotals.values.energy_kcal != null ||
                slotTotals.missing.length) ? (
                <div className="mt-2 rounded-lg border border-border/60 bg-card/60 p-2">
                  <p className="mb-1 text-[10.5px] font-semibold text-muted-foreground">
                    {slot.label} nutrients
                  </p>
                  <NutrientTable
                    values={slotTotals.values}
                    missing={slotTotals.missing}
                    compact
                  />
                </div>
              ) : null}

              <div className="mt-2 space-y-1.5">
                <FoodPicker
                  foods={foods}
                  onSelect={(food) => addFood(slot.value, food)}
                  preferMafoods
                  avoidText={personalization.avoidText}
                  onNoMatch={(query) => void requestMissingFood(query)}
                  placeholder={`Add an MFCT food to ${slot.label.toLowerCase()}`}
                />
                {recipes.length > 0 ? (
                  <Select
                    key={`${slot.value}-${items.length}`}
                    onValueChange={(v) => addRecipe(slot.value, v)}
                  >
                    <SelectTrigger className="h-9 rounded-lg text-[12px]">
                      <SelectValue placeholder="Add a saved recipe" />
                    </SelectTrigger>
                    <SelectContent>
                      {recipes.map((r: RecipeRecord) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </div>
            </div>
          );
        })}

        {dayBreakdown.warnings.length > 0 ? (
          <ul className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11.5px] leading-relaxed text-amber-900">
            {dayBreakdown.warnings.map((w) => (
              <li key={w} className="flex gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {w}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="surface space-y-2 p-4 print:break-inside-avoid">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold">Shopping list</h2>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !planId || !form.meals.length}
            onClick={() => void regenerateShoppingList()}
          >
            {shoppingList.data ? "Refresh list" : "Generate list"}
          </Button>
        </div>
        {!planId ? (
          <p className="text-[11.5px] text-muted-foreground">
            Save the plan first, then generate a shopping list from foods and
            recipe ingredients.
          </p>
        ) : shoppingList.data?.items?.length ? (
          <>
            <ul className="divide-y divide-border/70 text-[12px]">
              {shoppingList.data.items.map((item) => (
                <li
                  key={`${item.name}-${item.total_g}`}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-1.5"
                >
                  <span>
                    {item.name}
                    <span className="ml-1.5 text-[11px] text-muted-foreground">
                      {round(item.total_g, 0)} g
                    </span>
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {item.estimated_cost_mwk != null
                      ? `~${item.estimated_cost_mwk} MWK`
                      : "price n/a"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-muted-foreground">
              Estimated total{" "}
              {shoppingList.data.items.some(
                (item) => item.estimated_cost_mwk != null,
              )
                ? `${shoppingList.data.items.reduce(
                    (sum, item) => sum + (item.estimated_cost_mwk ?? 0),
                    0,
                  )} MWK (priced items only)`
                : "unavailable — add local food prices"}
              .
            </p>
          </>
        ) : (
          <p className="text-[11.5px] text-muted-foreground">
            No shopping list yet. Generate one after the meal items are set.
          </p>
        )}
      </section>

      <section className="surface space-y-2 p-4">
        <h2 className="text-[14px] font-semibold">Day {activeDay} totals</h2>
        <NutrientTable
          values={dayBreakdown.day.values}
          missing={dayBreakdown.day.missing}
          compact
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-muted/50 p-2.5">
            <p className="label-xs">Energy against target</p>
            <p className="mt-0.5 text-[13px] font-semibold">
              {dayEnergy == null
                ? "Not calculable"
                : `${round(dayEnergy, 0)} kcal`}
              {energyPercent != null ? ` · ${round(energyPercent, 0)}%` : ""}
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 p-2.5">
            <p className="label-xs">Protein against target</p>
            <p className="mt-0.5 text-[13px] font-semibold">
              {dayProtein == null
                ? "Not calculable"
                : `${round(dayProtein, 1)} g`}
              {Number(form.target_protein_g) > 0 && dayProtein != null
                ? ` · ${round((dayProtein / Number(form.target_protein_g)) * 100, 0)}%`
                : ""}
            </p>
          </div>
        </div>
        <p className="rounded-xl bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
          A plan built here supports counselling; it is not a prescription.
          Clinical targets and any nutrition support plan need review by the
          treating team.
        </p>
      </section>
    </div>
  );
}
