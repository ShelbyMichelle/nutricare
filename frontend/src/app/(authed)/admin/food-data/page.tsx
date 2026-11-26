"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  FileUp,
  Ruler,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  ProvenanceBadge,
  QualityBadge,
} from "@/components/foods/FoodBadges";
import FoodImportDialog from "@/components/foods/FoodImportDialog";
import { Button } from "@/components/ui/button";
import {
  referenceStandardsQuery,
  useFoodLibrary,
} from "@/hooks/useFoodLibrary";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate, fmtDateTime } from "@/lib/format";
import {
  MAFOODS,
  foodCompleteness,
  isMissing,
  type FoodRecord,
} from "@/lib/nutrients";

function asArray<T>(res: T[] | { items?: T[] } | null | undefined): T[] {
  if (Array.isArray(res)) return res;
  return res?.items ?? [];
}

type FoodRevision = {
  id: string;
  food_name?: string;
  food_code?: string | null;
  created_date?: string | null;
  changed_by_email?: string | null;
  change_note?: string | null;
  previous?: Array<{ label: string; value: unknown }>;
};

type ReferenceStandard = {
  id: string;
  name?: string;
  source?: string;
  created_date?: string | null;
};

export default function FoodDataAdminPage() {
  const { user, isAdmin, loading } = useWorkspace();
  const queryClient = useQueryClient();
  const [importOpen, setImportOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { foods, portions } = useFoodLibrary();
  const standards = useQuery({
    ...referenceStandardsQuery,
    enabled: isAdmin,
  });

  const revisions = useQuery({
    queryKey: ["food-revisions"],
    enabled: isAdmin,
    queryFn: async () =>
      asArray(
        await api.entities.FoodRevision.list("-created_date", 20),
      ) as FoodRevision[],
  });

  const pending = foods.filter(
    (food) => !food.verified || isMissing(food.energy_kcal),
  );
  const localExtensions = foods.filter(
    (food) => food.provenance === "local_extension",
  );
  const missingValues = foods.filter(
    (food) => foodCompleteness(food).recorded === 0,
  );

  async function verify(food: FoodRecord) {
    setBusyId(food.id);
    try {
      await api.entities.FoodItem.update(food.id, {
        verified: true,
        verified_at: new Date().toISOString(),
        verified_by: user?.email,
      });
      void queryClient.invalidateQueries({ queryKey: ["foods"] });
      toast.success(`${food.name} marked verified`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update the record",
      );
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">Loading workspace…</p>
    );
  }

  if (!isAdmin) {
    return (
      <section className="surface p-5">
        <h1 className="text-[16px] font-semibold">Food data</h1>
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          Only platform administrators can manage food data imports and
          verification.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold">Food data</h2>
          <p className="mt-0.5 max-w-xl text-[12px] leading-relaxed text-muted-foreground">
            Dataset imports, verification of local foods, portion weights and
            revision history. Only a file you are permitted to use should ever
            be imported.
          </p>
        </div>
        <Button size="sm" onClick={() => setImportOpen(true)}>
          <FileUp className="h-3.5 w-3.5" /> Import dataset
        </Button>
      </header>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Stat label="Foods" value={foods.length} />
        <Stat label="Awaiting review" value={pending.length} />
        <Stat label="Local extensions" value={localExtensions.length} />
        <Stat label="Portion weights" value={portions.length} />
      </div>

      <section className="surface space-y-2 p-4">
        <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold">
          <ShieldCheck className="h-4 w-4" /> Source attribution
        </h3>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          {MAFOODS.title} · {MAFOODS.publisher}. Every imported record keeps its
          own source, reference and dataset edition.
          {MAFOODS.url ? " Official table: " : ""}
          {MAFOODS.url && (
            <a
              href={MAFOODS.url}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              open the MAFOODS composition table
            </a>
          )}
        </p>
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-900">
          {MAFOODS.note}
        </p>
        <p className="text-[11.5px] text-muted-foreground">
          {missingValues.length} record
          {missingValues.length === 1 ? "" : "s"} still have no nutrient values.
          Recorded values are never overwritten in place: an edit stores the
          earlier values in the revision history.
        </p>
      </section>

      <section className="surface p-4">
        <h3 className="text-[13.5px] font-semibold">
          Awaiting verification or values
        </h3>
        {pending.length ? (
          <ul className="mt-2 divide-y divide-border/70">
            {pending.slice(0, 12).map((food) => (
              <li
                key={food.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium">
                    {food.name}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    {food.food_code ? `#${food.food_code} · ` : ""}
                    {foodCompleteness(food).recorded} of 19 nutrients
                    <ProvenanceBadge value={food.provenance} />
                    <QualityBadge
                      value={food.data_quality}
                      verified={food.verified}
                    />
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={
                    busyId === food.id || isMissing(food.energy_kcal)
                  }
                  onClick={() => void verify(food)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                  {isMissing(food.energy_kcal) ? "Needs values" : "Verify"}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[12px] text-muted-foreground">
            Every record is verified with values recorded.
          </p>
        )}
        {pending.length > 12 && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {pending.length - 12} more in the food database.
          </p>
        )}
      </section>

      <section className="surface p-4">
        <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold">
          <Ruler className="h-4 w-4" /> Portion weights
        </h3>
        <p className="mt-1 text-[11.5px] text-muted-foreground">
          Household measures are stored per food. {portions.length} weight
          {portions.length === 1 ? "" : "s"} recorded across{" "}
          {new Set(portions.map((p) => p.food_id)).size} foods. Add them from a
          food&apos;s detail card.
        </p>
      </section>

      <section className="surface p-4">
        <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold">
          <ScrollText className="h-4 w-4" /> Revision history
        </h3>
        {revisions.isLoading ? (
          <div className="mt-2 h-16 animate-pulse rounded-xl bg-muted" />
        ) : (revisions.data ?? []).length ? (
          <ul className="mt-2 divide-y divide-border/70">
            {(revisions.data ?? []).map((revision) => (
              <li key={revision.id} className="py-2">
                <p className="text-[12.5px] font-medium">
                  {revision.food_name ?? "Food"}{" "}
                  <span className="font-normal text-muted-foreground">
                    #{revision.food_code ?? "—"}
                  </span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {fmtDateTime(revision.created_date)} ·{" "}
                  {revision.changed_by_email ?? "unknown"} ·{" "}
                  {revision.change_note ?? "no note"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Earlier values:{" "}
                  {(revision.previous ?? [])
                    .filter((row) => !isMissing(row.value))
                    .slice(0, 5)
                    .map((row) => `${row.label} ${row.value}`)
                    .join(" · ") || "none recorded"}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[12px] text-muted-foreground">
            No revisions yet. Editing a food&apos;s values creates the first
            entry.
          </p>
        )}
      </section>

      <section className="surface p-4">
        <h3 className="text-[13.5px] font-semibold">Reference standards</h3>
        <p className="mt-1 text-[11.5px] text-muted-foreground">
          {(standards.data ?? []).length} standard
          {(standards.data ?? []).length === 1 ? "" : "s"} recorded by
          professionals, each with its citation. Dietary assessments compare
          intake only with a selected standard.
        </p>
        {!!(standards.data ?? []).length && (
          <ul className="mt-2 space-y-1">
            {(standards.data as ReferenceStandard[]).map((standard) => (
              <li key={standard.id} className="text-[12px]">
                <span className="font-medium">{standard.name}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {standard.source} · {fmtDate(standard.created_date)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <FoodImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        existingFoods={foods}
        verifiedBy={user?.email}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="surface p-3">
      <p className="label-xs">{label}</p>
      <p className="mt-0.5 text-[20px] font-semibold leading-none">{value}</p>
    </div>
  );
}
