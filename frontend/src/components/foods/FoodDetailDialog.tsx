"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  CircleDashed,
  Pencil,
  Ruler,
} from "lucide-react";
import { toast } from "sonner";
import {
  GroupBadge,
  ProvenanceBadge,
  QualityBadge,
} from "@/components/foods/FoodBadges";
import NutrientTable from "@/components/foods/NutrientTable";
import PortionInput from "@/components/foods/PortionInput";
import PortionMeasureForm from "@/components/foods/PortionMeasureForm";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Image } from "@/components/ui/image";
import { api } from "@/lib/entities";
import { fmtDate, fmtDateTime } from "@/lib/format";
import {
  DATA_QUALITY,
  MAFOODS,
  NUTRIENT_KEYS,
  PREPARATION_STATES,
  foodCompleteness,
  isMissing,
  labelOf,
  nutrientValue,
  resolvePortion,
  round,
  scaleFood,
  type FoodRecord,
  type PortionRecord,
} from "@/lib/nutrients";

type FoodRevision = {
  id: string;
  created_date?: string;
  changed_by_email?: string;
  change_note?: string;
  previous?: Array<{ label: string; value: unknown }>;
};

type FoodDetailDialogProps = {
  food: FoodRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  portions?: PortionRecord[];
  isAdmin?: boolean;
  onEdit?: (food: FoodRecord) => void;
  onChanged?: () => void;
};

export default function FoodDetailDialog({
  food,
  open,
  onOpenChange,
  portions = [],
  isAdmin,
  onEdit,
  onChanged,
}: FoodDetailDialogProps) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("100");
  const [unit, setUnit] = useState("g");
  const [showMeasureForm, setShowMeasureForm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setAmount("100");
    setUnit("g");
    setShowMeasureForm(false);
  }, [food?.id]);

  const revisions = useQuery({
    queryKey: ["food-revisions", food?.id],
    enabled: open && !!food?.id,
    queryFn: async () =>
      (await api.entities.FoodRevision.filter(
        { food_id: food!.id },
        { sort: "-created_date", limit: 20 },
      )) as FoodRevision[],
  });

  if (!food) return null;

  const resolved = unit
    ? resolvePortion({ food, portions, amount, unit })
    : { grams: null, error: null };
  const scaled =
    resolved.grams && resolved.grams > 0 ? scaleFood(food, resolved.grams) : null;
  const missing = NUTRIENT_KEYS.filter((key) =>
    isMissing(nutrientValue(food, key)),
  );
  const { recorded, total } = foodCompleteness(food);
  const quality =
    DATA_QUALITY.find((item) => item.value === food.data_quality) ??
    DATA_QUALITY[4];

  async function toggleVerified() {
    setBusy(true);
    try {
      const next = !food!.verified;
      await api.entities.FoodItem.update(food!.id, {
        verified: next,
        verified_at: next ? new Date().toISOString() : null,
      });
      toast.success(next ? "Marked as verified" : "Verification removed");
      await queryClient.invalidateQueries({ queryKey: ["foods"] });
      onChanged?.();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update verification",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] max-w-2xl overflow-y-auto scrollbar-slim">
        <DialogHeader>
          <DialogTitle className="pr-6 text-left text-lg leading-snug">
            {food.name}
          </DialogTitle>
          <DialogDescription className="text-left">
            {[
              food.english_name && food.english_name !== food.name
                ? food.english_name
                : null,
              food.local_names,
              food.food_code ? `Code ${food.food_code}` : null,
            ]
              .filter(Boolean)
              .join(" · ") || "No local name or code recorded"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {food.image_url ? (
            <div className="overflow-hidden rounded-xl">
              <Image
                src={food.image_url}
                alt={food.name}
                className="h-40 w-full"
                fittingType="fill"
              />
              {food.image_credit ? (
                <p className="bg-muted px-2 py-1 text-[10.5px] text-muted-foreground">
                  Photo: {food.image_credit}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5">
            <GroupBadge value={food.food_group} />
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-medium">
              {labelOf(
                [...PREPARATION_STATES],
                food.preparation_state,
                "Preparation not stated",
              )}
            </span>
            <QualityBadge value={food.data_quality} verified={food.verified} />
            <ProvenanceBadge value={food.provenance} />
          </div>

          {food.description ? (
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              {food.description}
            </p>
          ) : null}

          <div className="grid gap-2 rounded-xl bg-muted/50 p-3 text-[11.5px] sm:grid-cols-2">
            <p>
              <span className="text-muted-foreground">Nutrients recorded:</span>{" "}
              <span className="font-semibold">
                {recorded} of {total}
              </span>
            </p>
            <p>
              <span className="text-muted-foreground">Edible portion:</span>{" "}
              <span className="font-semibold">
                {isMissing(food.edible_portion_percent)
                  ? "not recorded"
                  : `${round(Number(food.edible_portion_percent), 0)}%`}
              </span>
            </p>
            <p>
              <span className="text-muted-foreground">Density:</span>{" "}
              <span className="font-semibold">
                {isMissing(food.density_g_per_ml)
                  ? "not measured"
                  : `${food.density_g_per_ml} g/ml`}
              </span>
            </p>
            <p>
              <span className="text-muted-foreground">Revision:</span>{" "}
              <span className="font-semibold">{food.revision ?? 1}</span>
            </p>
            {food.seasonality ? (
              <p>
                <span className="text-muted-foreground">Season:</span>{" "}
                <span className="font-semibold">{food.seasonality}</span>
              </p>
            ) : null}
            {food.regional_names ? (
              <p className="sm:col-span-2">
                <span className="text-muted-foreground">Regional names:</span>{" "}
                {food.regional_names}
              </p>
            ) : null}
          </div>

          <div className="rounded-xl border border-border/70 p-3">
            <p className="label-xs mb-1">Source and citation</p>
            <p className="text-[12px] leading-relaxed">
              {food.source || "No source recorded"}
              {food.reference ? ` · ${food.reference}` : ""}
              {food.year ? ` · ${food.year}` : ""}
            </p>
            {(food.dataset_edition || food.dataset_version) && (
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                {[
                  food.dataset_edition,
                  food.dataset_version && `version ${food.dataset_version}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            {food.source_url ? (
              <a
                href={food.source_url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block text-[11.5px] font-medium text-primary underline-offset-2 hover:underline"
              >
                Open the source
              </a>
            ) : null}
            {quality ? (
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {quality.blurb}
              </p>
            ) : null}
            {food.provenance === "local_extension" ? (
              <p className="mt-1.5 rounded-lg bg-violet-50 px-2 py-1 text-[11px] text-violet-900">
                This is a local extension, not an official MAFOODS value.
              </p>
            ) : null}
            {food.notes ? (
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                {food.notes}
              </p>
            ) : null}
          </div>

          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <p className="label-xs">Nutrients per 100 g edible portion</p>
              <span className="text-[10.5px] text-muted-foreground">
                {missing.length} not recorded
              </span>
            </div>
            <NutrientTable values={food} compact />
          </div>

          <div className="rounded-xl border border-border/70 p-3">
            <p className="label-xs mb-2 flex items-center gap-1.5">
              <Ruler className="h-3.5 w-3.5" /> Portion to grams
            </p>
            <PortionInput
              food={food}
              portions={portions}
              amount={amount}
              unit={unit}
              onAmount={setAmount}
              onUnit={setUnit}
            />
            {resolved.grams && resolved.grams > 0 && scaled ? (
              <div className="mt-3">
                <p className="mb-1 text-[11.5px] font-medium">
                  Nutrients in {round(resolved.grams, 1)} g
                </p>
                <NutrientTable values={scaled.values} compact />
              </div>
            ) : null}
            <div className="mt-3 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Recorded measures
              </p>
              {portions.length ? (
                portions.map((portion) => (
                  <p key={portion.id} className="text-[11.5px]">
                    {portion.measure || portion.label} ={" "}
                    <span className="font-semibold">
                      {round(portion.grams, 1)} g
                    </span>
                    {portion.source ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · {portion.source}
                      </span>
                    ) : null}
                  </p>
                ))
              ) : (
                <p className="text-[11.5px] text-muted-foreground">
                  No household measure has been weighed for this food yet.
                </p>
              )}
              {isAdmin ? (
                <div className="pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowMeasureForm((value) => !value)}
                  >
                    {showMeasureForm ? "Close" : "Add a measure"}
                  </Button>
                  {showMeasureForm ? (
                    <div className="mt-2">
                      <PortionMeasureForm
                        food={food}
                        onSaved={() => {
                          setShowMeasureForm(false);
                          void queryClient.invalidateQueries({
                            queryKey: ["food-portions"],
                          });
                          onChanged?.();
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {revisions.data?.length ? (
            <div className="rounded-xl border border-border/70 p-3">
              <p className="label-xs mb-1.5">Revision history</p>
              <ul className="space-y-2">
                {revisions.data.map((revision) => (
                  <li key={revision.id} className="text-[11.5px]">
                    <p className="font-medium">
                      {fmtDateTime(revision.created_date)} ·{" "}
                      {revision.changed_by_email ?? "unknown"}
                    </p>
                    {revision.change_note ? (
                      <p className="text-muted-foreground">
                        {revision.change_note}
                      </p>
                    ) : null}
                    <p className="text-muted-foreground">
                      {(revision.previous ?? [])
                        .filter((row) => !isMissing(row.value))
                        .slice(0, 6)
                        .map((row) => `${row.label}: ${row.value}`)
                        .join(" · ") || "No earlier values recorded"}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="rounded-xl bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
            {MAFOODS.note} Source: {MAFOODS.title}, {MAFOODS.publisher}.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin ? (
              <>
                <Button size="sm" onClick={() => onEdit?.(food)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={toggleVerified}
                  disabled={busy}
                >
                  {food.verified ? (
                    <CircleDashed className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  {food.verified ? "Remove verification" : "Mark verified"}
                </Button>
              </>
            ) : null}
            <span className="text-[11px] text-muted-foreground">
              Added {fmtDate(food.created_date)}
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
