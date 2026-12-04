"use client";

import { useMemo, useState } from "react";
import {
  BookOpenCheck,
  CheckCircle2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFoodLibrary } from "@/hooks/useFoodLibrary";
import {
  isMissing,
  round,
  type FoodRecord,
} from "@/lib/nutrients";
import { cn } from "@/lib/utils";

const CORE = ["energy_kcal", "protein_g", "carb_g", "fat_g"] as const;

type ExerciseLine = {
  food: FoodRecord;
  grams: number;
  energy: number;
  protein: number;
  carb: number;
  fat: number;
};

type Exercise = {
  seed: number;
  lines: ExerciseLine[];
  totals: { energy: number; protein: number; carb: number; fat: number };
};

function nutrient(food: FoodRecord, key: (typeof CORE)[number]) {
  const value = food[key];
  return typeof value === "number" ? value : Number(value);
}

function buildExercise(foods: FoodRecord[], seed: number): Exercise | null {
  const usable = foods.filter((food) =>
    CORE.every((key) => !isMissing(food[key])),
  );
  if (usable.length < 3) return null;
  const shuffled = [...usable].sort(() => Math.random() - 0.5).slice(0, 3);
  const grams = shuffled.map(() => 50 + Math.floor(Math.random() * 6) * 25);
  const lines = shuffled.map((food, index) => {
    const g = grams[index];
    return {
      food,
      grams: g,
      energy: (nutrient(food, "energy_kcal") * g) / 100,
      protein: (nutrient(food, "protein_g") * g) / 100,
      carb: (nutrient(food, "carb_g") * g) / 100,
      fat: (nutrient(food, "fat_g") * g) / 100,
    };
  });
  const totals = lines.reduce(
    (acc, line) => ({
      energy: acc.energy + line.energy,
      protein: acc.protein + line.protein,
      carb: acc.carb + line.carb,
      fat: acc.fat + line.fat,
    }),
    { energy: 0, protein: 0, carb: 0, fat: 0 },
  );
  return { seed, lines, totals };
}

export default function FoodPracticePage() {
  const { foods, isLoading } = useFoodLibrary();
  const [seed, setSeed] = useState(1);
  const [answers, setAnswers] = useState({ energy: "", protein: "" });
  const [checked, setChecked] = useState(false);

  const exercise = useMemo(() => buildExercise(foods, seed), [foods, seed]);
  const usableCount = foods.filter((food) =>
    CORE.every((key) => !isMissing(food[key])),
  ).length;

  function next() {
    setSeed((s) => s + 1);
    setAnswers({ energy: "", protein: "" });
    setChecked(false);
  }

  function verdict(entered: string, expected: number) {
    if (entered === "" || !Number.isFinite(Number(entered))) return "empty";
    const diff = Math.abs(Number(entered) - expected);
    return diff <= Math.max(expected * 0.05, 5) ? "correct" : "wrong";
  }

  if (isLoading) return <div className="surface h-56 animate-pulse" />;

  return (
    <div className="space-y-4">
      <header>
        <p className="label-xs">Student practice</p>
        <h1 className="mt-1 text-[24px] font-semibold leading-tight sm:text-[28px]">
          Food composition exercises
        </h1>
        <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted-foreground">
          Calculate the nutrients in a weighed meal from the database values,
          then compare your answer with the worked solution.
        </p>
      </header>

      {!exercise ? (
        <div className="surface flex flex-col items-center px-5 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-primary">
            <BookOpenCheck className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-[15px] font-semibold">
            Not enough complete foods yet
          </h2>
          <p className="mt-1 max-w-md text-[12.5px] leading-relaxed text-muted-foreground">
            Exercises need at least three foods with recorded energy, protein,
            carbohydrate and fat. Currently {usableCount} food
            {usableCount === 1 ? "" : "s"} qualify. An administrator can review
            imported MAFOODS foods or enter values from the cited table.
          </p>
        </div>
      ) : (
        <>
          <section className="surface space-y-2.5 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Meal to calculate</h2>
              <Button size="sm" variant="outline" onClick={next}>
                <RefreshCw className="h-3.5 w-3.5" /> New exercise
              </Button>
            </div>
            <ul className="divide-y divide-border/70">
              {exercise.lines.map((line) => (
                <li key={line.food.id} className="py-2">
                  <p className="text-[13px] font-medium">{line.food.name}</p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {line.grams} g · {line.food.source || "source not recorded"}
                  </p>
                </li>
              ))}
            </ul>
            <p className="text-[11.5px] text-muted-foreground">
              Question: what are the total energy (kcal) and total protein (g)
              of this meal? Answers within 5% are accepted.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Total energy (kcal)</Label>
                <Input
                  type="number"
                  step="any"
                  className="soft-input"
                  value={answers.energy}
                  onChange={(e) =>
                    setAnswers((a) => ({ ...a, energy: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Total protein (g)</Label>
                <Input
                  type="number"
                  step="any"
                  className="soft-input"
                  value={answers.protein}
                  onChange={(e) =>
                    setAnswers((a) => ({ ...a, protein: e.target.value }))
                  }
                />
              </div>
            </div>
            <Button size="sm" onClick={() => setChecked(true)}>
              Show worked solution
            </Button>
          </section>

          {checked && (
            <section className="surface space-y-3 p-4">
              <h2 className="text-[15px] font-semibold">Worked solution</h2>
              <ol className="space-y-1.5 text-[12.5px]">
                {exercise.lines.map((line) => (
                  <li key={line.food.id}>
                    <span className="font-medium">{line.food.name}</span>:
                    energy {round(line.food.energy_kcal, 1)} kcal/100 g ×{" "}
                    {line.grams} g ÷ 100 ={" "}
                    <span className="font-semibold">
                      {round(line.energy, 1)} kcal
                    </span>
                    ; protein {round(line.food.protein_g, 1)} g/100 g ×{" "}
                    {line.grams} g ÷ 100 ={" "}
                    <span className="font-semibold">
                      {round(line.protein, 1)} g
                    </span>
                  </li>
                ))}
              </ol>
              <div className="grid gap-2 sm:grid-cols-2">
                <VerdictRow
                  label="Energy"
                  entered={answers.energy}
                  expected={exercise.totals.energy}
                  unit="kcal"
                  status={verdict(answers.energy, exercise.totals.energy)}
                />
                <VerdictRow
                  label="Protein"
                  entered={answers.protein}
                  expected={exercise.totals.protein}
                  unit="g"
                  status={verdict(answers.protein, exercise.totals.protein)}
                />
              </div>
              <div className="rounded-xl bg-muted/50 p-3 text-[12px]">
                <p className="font-semibold">Total for the meal</p>
                <p className="mt-0.5">
                  Energy {round(exercise.totals.energy, 0)} kcal · Protein{" "}
                  {round(exercise.totals.protein, 1)} g · Carbohydrate{" "}
                  {round(exercise.totals.carb, 1)} g · Fat{" "}
                  {round(exercise.totals.fat, 1)} g
                </p>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Energy from the macronutrients would be{" "}
                  {round(
                    exercise.totals.carb * 4 +
                      exercise.totals.protein * 4 +
                      exercise.totals.fat * 9,
                    0,
                  )}{" "}
                  kcal using 4/4/9 factors. A difference from the listed energy
                  is expected where fibre, alcohol or specific Atwater factors
                  were used in the source.
                </p>
              </div>
              <p className="rounded-xl bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
                Values come from each food&apos;s own cited record. Where a
                source value is missing, the exercise leaves that food out
                rather than inventing a number.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function VerdictRow({
  label,
  entered,
  expected,
  unit,
  status,
}: {
  label: string;
  entered: string;
  expected: number;
  unit: string;
  status: "empty" | "correct" | "wrong";
}) {
  return (
    <div
      className={cn(
        "rounded-xl border p-2.5",
        status === "correct"
          ? "border-emerald-200 bg-emerald-50"
          : status === "wrong"
            ? "border-rose-200 bg-rose-50"
            : "border-border bg-muted/40",
      )}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] font-semibold">
        {status === "correct" ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
        ) : status === "wrong" ? (
          <XCircle className="h-3.5 w-3.5 text-rose-700" />
        ) : null}
        {entered === "" ? "No answer" : `${entered} ${unit}`} →{" "}
        {round(expected, 1)} {unit}
      </p>
    </div>
  );
}
