"use client";

import { CLEAR_EVENT } from "./temporary";

/**
 * Carries the calculated energy and protein targets (and age) from an
 * assessment result to the meal planner when the user presses
 * "Make a meal plan". The values live only in this page's memory: never in
 * the URL, browser storage, cookies or the server. The meal planner reads
 * them once on arrival and they are then forgotten. Reset, sign-out and the
 * idle lock also forget them.
 */
export interface MealPlanHandoff { energyKcal: number; proteinG: number; ageYears: number | null; from: "adult" | "child" }

let pending: MealPlanHandoff | null = null;
let listening = false;

export function setMealPlanHandoff(v: MealPlanHandoff) {
  pending = v;
  if (!listening && typeof window !== "undefined") {
    window.addEventListener(CLEAR_EVENT, () => { pending = null; });
    listening = true;
  }
}

/** Read the targets without forgetting them (safe to call from a state initializer). */
export function peekMealPlanHandoff(): MealPlanHandoff | null {
  return pending;
}

export function forgetMealPlanHandoff() {
  pending = null;
}
