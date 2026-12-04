"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Droplets, Plus, Trash2, Utensils, X } from "lucide-react";
import { toast } from "sonner";
import PortionInput from "@/components/foods/PortionInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { asArray } from "@/hooks/usePatientRecords";
import { useFoodLibrary } from "@/hooks/useFoodLibrary";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtNumber, todayISO } from "@/lib/format";
import {
  resolvePortion,
  type FoodRecord,
} from "@/lib/nutrients";

const MEALS = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

type FoodLog = {
  id: string;
  user_email?: string;
  log_date?: string;
  meal?: string;
  food_name?: string;
  amount_g?: number | null;
  energy_kcal?: number | null;
  protein_g?: number | null;
};

type WaterLog = {
  id: string;
  log_date?: string;
  volume_ml?: number | null;
  created_at?: string | null;
  created_date?: string | null;
};

type FoodLogSectionProps = {
  targets?: {
    energy?: number | null;
    protein?: number | null;
    fluid?: number | null;
  } | null;
};

function nutrientsFromGrams(food: FoodRecord, grams: number) {
  const scale = grams / 100;
  return {
    energy:
      food.energy_kcal != null
        ? String(Math.round(food.energy_kcal * scale))
        : "",
    protein:
      food.protein_g != null
        ? String(Number((food.protein_g * scale).toFixed(1)))
        : "",
  };
}

export default function FoodLogSection({ targets }: FoodLogSectionProps) {
  const { user } = useWorkspace();
  const queryClient = useQueryClient();
  const { foods, portionsByFood } = useFoodLibrary();
  const [date, setDate] = useState(todayISO());
  const [meal, setMeal] = useState("breakfast");
  const [selectedFood, setSelectedFood] = useState<FoodRecord | null>(null);
  const [entry, setEntry] = useState({
    food: "",
    amount: "100",
    unit: "g",
    energy: "",
    protein: "",
  });
  const [busy, setBusy] = useState(false);
  const [waterBusy, setWaterBusy] = useState(false);
  const [customMl, setCustomMl] = useState("");

  const logsQuery = useQuery({
    queryKey: ["food-logs", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.FoodLog.filter({ user_email: user!.email }),
      ) as FoodLog[],
  });
  const waterQuery = useQuery({
    queryKey: ["water-logs", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.HydrationLog.filter({ user_email: user!.email }),
      ) as WaterLog[],
  });

  const todaysLogs = (logsQuery.data ?? []).filter(
    (l) => (l.log_date ?? "").slice(0, 10) === date,
  );
  const todaysWater = useMemo(() => {
    return (waterQuery.data ?? [])
      .filter((l) => (l.log_date ?? "").slice(0, 10) === date)
      .slice()
      .sort((a, b) => {
        const ta = a.created_at ?? a.created_date ?? "";
        const tb = b.created_at ?? b.created_date ?? "";
        return ta.localeCompare(tb);
      });
  }, [waterQuery.data, date]);

  const totals = todaysLogs.reduce(
    (acc, l) => ({
      energy: acc.energy + (Number(l.energy_kcal) || 0),
      protein: acc.protein + (Number(l.protein_g) || 0),
    }),
    { energy: 0, protein: 0 },
  );
  const waterTotal = todaysWater.reduce(
    (s, l) => s + (Number(l.volume_ml) || 0),
    0,
  );

  const selectedPortions = selectedFood
    ? (portionsByFood[selectedFood.id] ?? [])
    : [];

  const matches = useMemo(() => {
    const term = entry.food.trim().toLowerCase();
    if (!term || selectedFood) return [];
    return foods
      .filter(
        (f) =>
          f.name?.toLowerCase().includes(term) ||
          f.local_names?.toLowerCase().includes(term),
      )
      .slice(0, 5);
  }, [entry.food, foods, selectedFood]);

  function applyAmountUnit(
    food: FoodRecord,
    amount: string,
    unit: string,
    portions = portionsByFood[food.id] ?? [],
  ) {
    const resolved = resolvePortion({ food, portions, amount, unit });
    const grams = resolved.grams;
    if (grams != null && grams > 0) {
      return { ...nutrientsFromGrams(food, grams), grams };
    }
    return { energy: "", protein: "", grams: null as number | null };
  }

  function pickFood(food: FoodRecord) {
    const portions = portionsByFood[food.id] ?? [];
    const hasMeasure = portions.some((p) => p.grams != null);
    const unit = hasMeasure ? portions.find((p) => p.grams != null)!.id : "g";
    const nextAmount = hasMeasure ? "1" : "100";
    const nutrients = applyAmountUnit(food, nextAmount, unit, portions);
    setSelectedFood(food);
    setEntry({
      food: food.name,
      amount: nextAmount,
      unit,
      energy: nutrients.energy,
      protein: nutrients.protein,
    });
  }

  function clearSelectedFood() {
    setSelectedFood(null);
    setEntry({ food: "", amount: "100", unit: "g", energy: "", protein: "" });
  }

  function onAmountChange(value: string) {
    setEntry((s) => {
      if (!selectedFood) return { ...s, amount: value };
      const nutrients = applyAmountUnit(selectedFood, value, s.unit);
      return {
        ...s,
        amount: value,
        energy: nutrients.energy,
        protein: nutrients.protein,
      };
    });
  }

  function onUnitChange(value: string) {
    setEntry((s) => {
      if (!selectedFood) return { ...s, unit: value };
      const nutrients = applyAmountUnit(selectedFood, s.amount, value);
      return {
        ...s,
        unit: value,
        energy: nutrients.energy,
        protein: nutrients.protein,
      };
    });
  }

  async function addEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.email) return;
    if (!entry.food.trim()) {
      toast.error("Add what you ate.");
      return;
    }

    let amountG: number | undefined;
    if (selectedFood) {
      const resolved = resolvePortion({
        food: selectedFood,
        portions: selectedPortions,
        amount: entry.amount,
        unit: entry.unit,
      });
      if (resolved.error || resolved.grams == null || resolved.grams <= 0) {
        toast.error(resolved.error || "Enter a portion amount we can weigh.");
        return;
      }
      amountG = resolved.grams;
    } else {
      const grams = Number(entry.amount);
      if (!Number.isFinite(grams) || grams <= 0) {
        toast.error("Enter the amount in grams.");
        return;
      }
      amountG = grams;
    }

    setBusy(true);
    try {
      await api.entities.FoodLog.create({
        user_email: user.email,
        log_date: date,
        meal,
        food_name: entry.food.trim(),
        amount_g: amountG,
        energy_kcal: entry.energy ? Number(entry.energy) : undefined,
        protein_g: entry.protein ? Number(entry.protein) : undefined,
      });
      await queryClient.invalidateQueries({
        queryKey: ["food-logs", user.email],
      });
      clearSelectedFood();
      toast.success("Added to today's log");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the entry",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeLog(log: FoodLog) {
    if (!user?.email) return;
    await api.entities.FoodLog.delete(log.id);
    await queryClient.invalidateQueries({
      queryKey: ["food-logs", user.email],
    });
  }

  async function addWater(ml: number) {
    if (!user?.email) return;
    if (!Number.isFinite(ml) || ml <= 0) {
      toast.error("Enter a water amount in mL.");
      return;
    }
    setWaterBusy(true);
    try {
      await api.entities.HydrationLog.create({
        user_email: user.email,
        log_date: date,
        volume_ml: ml,
      });
      await queryClient.invalidateQueries({
        queryKey: ["water-logs", user.email],
      });
      toast.success(`Added ${fmtNumber(ml, 0)} mL`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save water entry",
      );
    } finally {
      setWaterBusy(false);
    }
  }

  async function removeWater(log: WaterLog) {
    if (!user?.email) return;
    setWaterBusy(true);
    try {
      await api.entities.HydrationLog.delete(log.id);
      await queryClient.invalidateQueries({
        queryKey: ["water-logs", user.email],
      });
      toast.success("Water entry removed");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not remove water entry",
      );
    } finally {
      setWaterBusy(false);
    }
  }

  async function undoLastWater() {
    const last = todaysWater[todaysWater.length - 1];
    if (!last) {
      toast.error("No water entries to undo.");
      return;
    }
    await removeWater(last);
  }

  async function addCustomWater(e: React.FormEvent) {
    e.preventDefault();
    const ml = Number(customMl);
    await addWater(ml);
    setCustomMl("");
  }

  const energyPct = targets?.energy
    ? Math.min(100, Math.round((totals.energy / targets.energy) * 100))
    : 0;

  return (
    <div className="space-y-4">
      <section className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold">
            <Utensils className="h-4 w-4 text-primary" /> Food log
          </h2>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 w-[150px] rounded-lg"
            aria-label="Log date"
          />
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-accent/50 p-3">
            <p className="text-[10.5px] uppercase tracking-wide text-primary/70">
              Energy today
            </p>
            <p className="text-[15px] font-semibold text-primary">
              {fmtNumber(totals.energy, 0)} kcal{" "}
              {targets?.energy ? (
                <span className="text-[11px] font-medium text-muted-foreground">
                  of {fmtNumber(targets.energy, 0)}
                </span>
              ) : null}
            </p>
            {targets?.energy ? (
              <Progress value={energyPct} className="mt-1.5 h-1.5" />
            ) : null}
          </div>
          <div className="rounded-xl bg-muted p-3">
            <p className="text-[10.5px] uppercase tracking-wide text-muted-foreground">
              Protein today
            </p>
            <p className="text-[15px] font-semibold">
              {fmtNumber(totals.protein)} g{" "}
              {targets?.protein ? (
                <span className="text-[11px] font-medium text-muted-foreground">
                  of {fmtNumber(targets.protein)}
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <form onSubmit={addEntry} className="mt-3 space-y-2">
          <div className="grid gap-2 sm:grid-cols-[1.6fr_1fr_0.9fr]">
            <div className="relative">
              {selectedFood ? (
                <div className="flex h-10 items-center gap-2 rounded-xl border border-border bg-white px-2">
                  {selectedFood.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedFood.image_url}
                      alt=""
                      className="h-7 w-7 rounded-md object-cover"
                    />
                  ) : (
                    <span className="grid h-7 w-7 place-items-center rounded-md bg-muted text-[10px] text-muted-foreground">
                      Food
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">
                    {selectedFood.name}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={clearSelectedFood}
                    aria-label="Clear selected food"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <>
                  <Input
                    value={entry.food}
                    onChange={(e) =>
                      setEntry((s) => ({ ...s, food: e.target.value }))
                    }
                    placeholder="What did you eat? e.g. nsima, beans, usipa"
                    className="h-10 rounded-xl"
                    aria-label="Food eaten"
                  />
                  {matches.length > 0 && entry.food ? (
                    <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-border bg-white shadow-lg">
                      {matches.map((f) => (
                        <li key={f.id}>
                          <button
                            type="button"
                            onClick={() => pickFood(f)}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] hover:bg-accent/60"
                          >
                            {f.image_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={f.image_url}
                                alt=""
                                className="h-8 w-8 shrink-0 rounded-md object-cover"
                              />
                            ) : (
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-muted text-[9px] text-muted-foreground">
                                —
                              </span>
                            )}
                            <span className="min-w-0 flex-1 truncate">
                              {f.name}
                            </span>
                            <span className="shrink-0 text-[10.5px] text-muted-foreground">
                              {f.energy_kcal != null
                                ? `${fmtNumber(f.energy_kcal, 0)} kcal/100g`
                                : "values pending"}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </>
              )}
            </div>
            {selectedFood ? (
              <PortionInput
                food={selectedFood}
                portions={selectedPortions}
                amount={entry.amount}
                unit={entry.unit}
                onAmount={onAmountChange}
                onUnit={onUnitChange}
              />
            ) : (
              <Input
                type="number"
                value={entry.amount}
                onChange={(e) =>
                  setEntry((s) => ({ ...s, amount: e.target.value }))
                }
                placeholder="grams"
                className="h-10 rounded-xl"
                aria-label="Amount in grams"
              />
            )}
            <Select value={meal} onValueChange={setMeal}>
              <SelectTrigger className="h-10 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MEALS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Input
              type="number"
              value={entry.energy}
              onChange={(e) =>
                setEntry((s) => ({ ...s, energy: e.target.value }))
              }
              placeholder="Energy (kcal) optional"
              className="h-10 rounded-xl"
              aria-label="Energy"
            />
            <Input
              type="number"
              value={entry.protein}
              onChange={(e) =>
                setEntry((s) => ({ ...s, protein: e.target.value }))
              }
              placeholder="Protein (g) optional"
              className="h-10 rounded-xl"
              aria-label="Protein"
            />
            <Button
              type="submit"
              disabled={busy}
              className="h-10 gap-1.5 rounded-xl"
            >
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
          <p className="text-[10.5px] text-muted-foreground">
            Pick a food to use household measures (cup, ladle, handful) when
            weights exist. Free-text entries use grams. Energy and protein fill
            from verified values when available.
          </p>
        </form>

        <ul className="mt-3 divide-y divide-border/70">
          {todaysLogs.map((l) => (
            <li
              key={l.id}
              className="flex items-center justify-between gap-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium capitalize">
                  {l.meal} · {l.food_name}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {l.amount_g ? `${l.amount_g} g · ` : ""}
                  {l.energy_kcal
                    ? `${fmtNumber(l.energy_kcal, 0)} kcal`
                    : "energy not recorded"}
                  {l.protein_g
                    ? ` · ${fmtNumber(l.protein_g)} g protein`
                    : ""}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeLog(l)}
                aria-label="Remove entry"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
          {todaysLogs.length === 0 ? (
            <li className="py-3 text-[12px] text-muted-foreground">
              Nothing logged for this day yet.
            </li>
          ) : null}
        </ul>
      </section>

      <section className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <Droplets className="h-4 w-4 text-primary" /> Water
          </h2>
          {todaysWater.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 rounded-lg text-[11.5px]"
              disabled={waterBusy}
              onClick={() => void undoLastWater()}
            >
              Undo last
            </Button>
          ) : null}
        </div>
        <p className="mt-1 text-[12.5px] text-muted-foreground">
          {fmtNumber(waterTotal, 0)} mL today
          {targets?.fluid
            ? ` of ${fmtNumber(targets.fluid, 0)} mL target`
            : ""}
        </p>
        {targets?.fluid ? (
          <Progress
            value={Math.min(
              100,
              Math.round((waterTotal / targets.fluid) * 100),
            )}
            className="mt-2 h-1.5"
          />
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {[250, 500, 750].map((ml) => (
            <Button
              key={ml}
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={waterBusy}
              onClick={() => void addWater(ml)}
            >
              + {ml} mL
            </Button>
          ))}
        </div>
        <form
          onSubmit={addCustomWater}
          className="mt-2 flex flex-wrap items-center gap-2"
        >
          <Input
            type="number"
            min="1"
            step="1"
            value={customMl}
            onChange={(e) => setCustomMl(e.target.value)}
            placeholder="Custom mL"
            className="h-9 w-[120px] rounded-lg"
            aria-label="Custom water amount in millilitres"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="h-9 rounded-lg"
            disabled={waterBusy || !customMl}
          >
            Add
          </Button>
        </form>
        <ul className="mt-3 divide-y divide-border/70">
          {todaysWater.map((l) => (
            <li
              key={l.id}
              className="flex items-center justify-between gap-3 py-2"
            >
              <p className="text-[12.5px] font-medium">
                {fmtNumber(l.volume_ml, 0)} mL
              </p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={waterBusy}
                onClick={() => void removeWater(l)}
                aria-label="Remove water entry"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
          {todaysWater.length === 0 ? (
            <li className="py-2 text-[12px] text-muted-foreground">
              No water logged for this day yet.
            </li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
