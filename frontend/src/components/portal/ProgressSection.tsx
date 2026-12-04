"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import TrendLines from "@/components/charts/TrendLines";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate, fmtNumber, todayISO } from "@/lib/format";

type WeightLog = {
  id: string;
  log_date: string;
  weight_kg: number;
};

type FoodLog = {
  id: string;
  log_date?: string;
  energy_kcal?: number | null;
};

type ProgressSectionProps = {
  heightCm?: number | null;
};

export default function ProgressSection({ heightCm }: ProgressSectionProps) {
  const { user } = useWorkspace();
  const queryClient = useQueryClient();
  const [weight, setWeight] = useState("");
  const [date, setDate] = useState(todayISO());
  const [busy, setBusy] = useState(false);

  const weightsQuery = useQuery({
    queryKey: ["weight-logs", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.WeightLog.filter({ user_email: user!.email }),
      ) as WeightLog[],
  });
  const logsQuery = useQuery({
    queryKey: ["food-logs", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.FoodLog.filter({ user_email: user!.email }),
      ) as FoodLog[],
  });

  const weights = useMemo(
    () =>
      [...(weightsQuery.data ?? [])].sort(
        (a, b) =>
          new Date(a.log_date).getTime() - new Date(b.log_date).getTime(),
      ),
    [weightsQuery.data],
  );

  const weightSeries = weights.map((w) => ({
    label: fmtDate(w.log_date, { year: undefined }),
    weight: Number(w.weight_kg),
    bmi: heightCm
      ? Number(
          (Number(w.weight_kg) / (Number(heightCm) / 100) ** 2).toFixed(1),
        )
      : null,
  }));

  const bmiSeries = useMemo(
    () =>
      heightCm
        ? weights
            .filter((w) => w.weight_kg)
            .map((w) => ({
              label: fmtDate(w.log_date, { year: undefined }),
              bmi: Number(
                (
                  Number(w.weight_kg) /
                  (Number(heightCm) / 100) ** 2
                ).toFixed(1),
              ),
            }))
        : [],
    [weights, heightCm],
  );

  const intakeSeries = useMemo(() => {
    const byDate: Record<string, number> = {};
    for (const l of logsQuery.data ?? []) {
      const key = (l.log_date ?? "").slice(0, 10);
      if (!key) continue;
      byDate[key] = (byDate[key] ?? 0) + (Number(l.energy_kcal) || 0);
    }
    return Object.entries(byDate)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .slice(-14)
      .map(([key, total]) => ({
        label: fmtDate(key, { year: undefined }),
        energy: Math.round(total),
      }));
  }, [logsQuery.data]);

  const first = weights[0];
  const last = weights[weights.length - 1];
  const delta =
    first && last ? Number(last.weight_kg) - Number(first.weight_kg) : null;

  async function addWeight(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.email || !weight) return;
    setBusy(true);
    try {
      await api.entities.WeightLog.create({
        user_email: user.email,
        log_date: date,
        weight_kg: Number(weight),
      });
      await queryClient.invalidateQueries({
        queryKey: ["weight-logs", user.email],
      });
      setWeight("");
      toast.success("Weight saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save your weight",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold">
            <Activity className="h-4 w-4 text-primary" /> Weight progress
          </h2>
          <Button asChild size="sm" variant="outline" className="rounded-lg">
            <Link href="/portal/progress-report">
              <Printer className="h-3.5 w-3.5" /> Print my progress
            </Link>
          </Button>
        </div>
        <form
          onSubmit={addWeight}
          className="mt-3 flex flex-wrap items-end gap-2"
        >
          <div className="space-y-1">
            <label
              className="text-[11px] text-muted-foreground"
              htmlFor="w-date"
            >
              Date
            </label>
            <Input
              id="w-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-10 w-[150px] rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label
              className="text-[11px] text-muted-foreground"
              htmlFor="w-value"
            >
              Weight (kg)
            </label>
            <Input
              id="w-value"
              type="number"
              step="0.1"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="h-10 w-[130px] rounded-xl"
              placeholder="e.g. 58.4"
            />
          </div>
          <Button
            type="submit"
            disabled={busy}
            className="h-10 gap-1.5 rounded-xl"
          >
            <Plus className="h-4 w-4" /> Save
          </Button>
        </form>

        {first && last ? (
          <div className="mt-3 rounded-xl bg-accent/50 px-3.5 py-2.5 text-[12px]">
            <span className="font-semibold text-primary">
              {fmtNumber(first.weight_kg)} kg → {fmtNumber(last.weight_kg)} kg
            </span>{" "}
            <span className="text-muted-foreground">
              ({delta != null && delta > 0 ? "+" : ""}
              {fmtNumber(delta)} kg since {fmtDate(first.log_date)})
            </span>
          </div>
        ) : null}

        {weightSeries.length > 1 ? (
          <div className="mt-3">
            <TrendLines
              data={weightSeries}
              unit="kg"
              series={[
                {
                  key: "weight",
                  label: "Weight",
                  color: "hsl(158 46% 24%)",
                },
              ]}
            />
          </div>
        ) : (
          <p className="mt-4 text-[12px] text-muted-foreground">
            Save at least two weights to see your trend.
          </p>
        )}
      </section>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">Body mass index trend</h2>
        {heightCm ? (
          bmiSeries.length > 1 ? (
            <div className="mt-3">
              <TrendLines
                data={bmiSeries}
                unit="kg/m²"
                series={[
                  { key: "bmi", label: "BMI", color: "hsl(168 44% 40%)" },
                ]}
              />
            </div>
          ) : (
            <p className="mt-2 text-[12px] text-muted-foreground">
              Save at least two weights to see your BMI trend.
            </p>
          )
        ) : (
          <p className="mt-2 text-[12px] text-muted-foreground">
            Your care team has not recorded your height yet, so BMI cannot be
            calculated.
          </p>
        )}
      </section>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">
          Energy logged (last 14 days)
        </h2>
        {intakeSeries.length > 1 ? (
          <div className="mt-3">
            <TrendLines
              data={intakeSeries}
              unit="kcal"
              series={[
                {
                  key: "energy",
                  label: "Energy",
                  color: "hsl(42 74% 48%)",
                },
              ]}
            />
          </div>
        ) : (
          <p className="mt-2 text-[12px] text-muted-foreground">
            Log food for a few days to see your intake pattern.
          </p>
        )}
        <p className="mt-2 text-[10.5px] leading-relaxed text-muted-foreground">
          Based on what you log, so it is only as complete as your entries.
          Bring your log to your next appointment.
        </p>
      </section>
    </div>
  );
}
