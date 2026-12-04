"use client";

import { type ChangeEvent, FormEvent, useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { api } from "@/lib/entities";
import {
  DATA_QUALITY,
  FOOD_GROUPS,
  NUTRIENTS,
  NUTRIENT_KEYS,
  PREPARATION_STATES,
  PROVENANCE,
  calculateMafoodsDerivations,
  isMissing,
  nutrientValue,
  type FoodRecord,
  type NutrientKey,
} from "@/lib/nutrients";

const EMPTY: Record<string, string | boolean> = {
  name: "",
  english_name: "",
  food_code: "",
  local_names: "",
  food_group: "staples",
  preparation_state: "not_stated",
  description: "",
  edible_portion_percent: "",
  density_g_per_ml: "",
  household_measure: "",
  serving_size_g: "",
  provenance: "local_extension",
  data_quality: "user_entered",
  dataset_edition: "",
  dataset_version: "",
  source: "",
  source_url: "",
  reference: "",
  year: "",
  seasonality: "",
  market_price_mwk_per_kg: "",
  market_price_source: "",
  market_price_date: "",
  regional_names: "",
  notes: "",
  image_url: "",
  image_credit: "",
  verified: false,
};

const REVISION_FIELDS = [
  ...NUTRIENT_KEYS,
  "name",
  "food_code",
  "english_name",
  "preparation_state",
  "edible_portion_percent",
  "source",
  "reference",
  "year",
  "data_quality",
  "market_price_mwk_per_kg",
  "market_price_source",
  "market_price_date",
];

function initialForm(food?: FoodRecord | null) {
  const base: Record<string, string | boolean> = { ...EMPTY };
  for (const key of Object.keys(EMPTY)) {
    const value = food?.[key as keyof FoodRecord];
    base[key] = value == null ? EMPTY[key] : (value as string | boolean);
  }
  base.verified = !!food?.verified;
  for (const nutrient of NUTRIENTS) {
    const value = food ? nutrientValue(food, nutrient.key) : null;
    base[nutrient.key] = isMissing(value) ? "" : String(value);
  }
  return base;
}

type FoodFormDialogProps = {
  food?: FoodRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
  verifiedBy?: string;
};

export default function FoodFormDialog({
  food,
  open,
  onOpenChange,
  onSaved,
  verifiedBy,
}: FoodFormDialogProps) {
  const editing = !!food?.id;
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [changeNote, setChangeNote] = useState("");
  const [form, setForm] = useState(() => initialForm(food));

  const set =
    (key: string) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));
  const setValue = (key: string) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function uploadPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/uploads", {
        method: "POST",
        body,
        credentials: "include",
      });
      if (!response.ok) throw new Error("Could not upload the photo");
      const data = (await response.json()) as { file_url: string };
      setForm((current) => ({ ...current, image_url: data.file_url }));
      toast.success(
        "Photo uploaded (stored publicly — anyone with the link can open it)",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not upload the photo",
      );
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      form.market_price_mwk_per_kg !== "" &&
      (!String(form.market_price_source).trim() || !String(form.market_price_date).trim())
    ) {
      toast.error("Add the market/source and date checked with each local price.");
      return;
    }
    if (form.provenance === "mafoods_2019" && !String(form.source).trim()) {
      toast.error(
        "Record the MAFOODS source and reference before saving official data.",
      );
      return;
    }

    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        name: String(form.name).trim(),
        english_name: String(form.english_name).trim() || undefined,
        food_code: String(form.food_code).trim() || undefined,
        local_names: String(form.local_names) || undefined,
        food_group: form.food_group,
        preparation_state: form.preparation_state,
        description: String(form.description) || undefined,
        edible_portion_percent:
          form.edible_portion_percent === ""
            ? undefined
            : Number(form.edible_portion_percent),
        density_g_per_ml:
          form.density_g_per_ml === ""
            ? undefined
            : Number(form.density_g_per_ml),
        household_measure: String(form.household_measure) || undefined,
        serving_size_g:
          form.serving_size_g === "" ? undefined : Number(form.serving_size_g),
        provenance: form.provenance,
        data_quality: form.data_quality,
        dataset_edition: String(form.dataset_edition) || undefined,
        dataset_version: String(form.dataset_version) || undefined,
        source: String(form.source) || undefined,
        source_url: String(form.source_url) || undefined,
        reference: String(form.reference) || undefined,
        year: form.year === "" ? undefined : Number(form.year),
        seasonality: String(form.seasonality) || undefined,
        market_price_mwk_per_kg:
          form.market_price_mwk_per_kg === ""
            ? null
            : Number(form.market_price_mwk_per_kg),
        market_price_source: String(form.market_price_source) || null,
        market_price_date: String(form.market_price_date) || null,
        regional_names: String(form.regional_names) || undefined,
        notes: String(form.notes) || undefined,
        image_url: String(form.image_url) || undefined,
        image_credit: String(form.image_credit) || undefined,
        verified: !!form.verified,
        verified_by: form.verified ? verifiedBy : undefined,
        verified_at: form.verified ? new Date().toISOString() : undefined,
      };

      for (const nutrient of NUTRIENTS) {
        payload[nutrient.key] =
          form[nutrient.key] === "" ? null : Number(form[nutrient.key]);
      }
      const mfctInputs = Object.fromEntries(
        NUTRIENTS.map(({ key }) => [key, payload[key] as number | null]),
      );
      const firstPass = calculateMafoodsDerivations(mfctInputs);
      const secondPass = calculateMafoodsDerivations({
        ...mfctInputs,
        protein_g: mfctInputs.protein_g ?? firstPass.protein_g,
        available_carbohydrate_g:
          mfctInputs.available_carbohydrate_g ?? firstPass.available_carbohydrate_g,
        total_carbohydrate_g:
          mfctInputs.total_carbohydrate_g ?? firstPass.total_carbohydrate_g,
      });
      const thirdPass = calculateMafoodsDerivations({
        ...mfctInputs,
        protein_g: mfctInputs.protein_g ?? firstPass.protein_g,
        available_carbohydrate_g:
          mfctInputs.available_carbohydrate_g ?? secondPass.available_carbohydrate_g,
        total_carbohydrate_g:
          mfctInputs.total_carbohydrate_g ?? secondPass.total_carbohydrate_g,
      });
      const derived = { ...firstPass, ...secondPass, ...thirdPass };
      for (const key of [
        "protein_g", "available_carbohydrate_g", "total_carbohydrate_g",
        "energy_kcal", "energy_kj", "vitamin_a_rae_ug", "vitamin_a_re_ug",
      ] as const) {
        if (payload[key] == null && derived[key] != null) payload[key] = derived[key];
      }

      if (editing && food) {
        const changed = REVISION_FIELDS.filter((key) => {
          const previous =
            key in food
              ? food[key as keyof FoodRecord]
              : nutrientValue(food, key as NutrientKey);
          return String(previous ?? "") !== String(payload[key] ?? "");
        });

        if (changed.length) {
          await api.entities.FoodRevision.create({
            food_id: food.id,
            food_name: food.name,
            food_code: food.food_code,
            changed_by_email: verifiedBy,
            change_note:
              changeNote.trim() ||
              `Revised: ${changed.slice(0, 8).join(", ")}${
                changed.length > 8 ? "…" : ""
              }`,
            previous: [
              ...NUTRIENTS.map((nutrient) => ({
                key: nutrient.key,
                label: nutrient.label,
                unit: nutrient.unit,
                value: nutrientValue(food, nutrient.key),
              })),
              ...Object.entries(food.nutrient_qualifiers ?? {}).map(([key, qualifier]) => ({
                key: `${key}_source_marker`,
                label: `${NUTRIENTS.find((item) => item.key === key)?.label ?? key} source marker`,
                value: qualifier?.raw_value ?? null,
              })),
              ...Object.entries(food.nutrient_origins ?? {}).map(([key, origin]) => ({
                key: `${key}_origin`,
                label: `${NUTRIENTS.find((item) => item.key === key)?.label ?? key} source origin`,
                value: origin ?? null,
              })),
              ...([
                ["market_price_mwk_per_kg", "Market price (MWK per kg)", food.market_price_mwk_per_kg],
                ["market_price_source", "Market price source", food.market_price_source],
                ["market_price_date", "Market price date", food.market_price_date],
              ] as const).map(([key, label, value]) => ({ key, label, value: value ?? null })),
            ],
            dataset_edition: food.dataset_edition,
            dataset_version: food.dataset_version,
          });
          payload.revision = (food.revision ?? 1) + 1;
        }
        await api.entities.FoodItem.update(food.id, payload);
      } else {
        await api.entities.FoodItem.create({
          ...payload,
          revision: payload.revision ?? 1,
        });
      }

      toast.success(
        editing
          ? "Food entry updated; earlier values kept in the revision history"
          : "Food added",
      );
      onSaved?.();
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save the food entry",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] max-w-2xl overflow-y-auto scrollbar-slim">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit food entry" : "Add a food entry"}
          </DialogTitle>
          <DialogDescription>
            Values are per 100 g edible portion from the cited source. Leave a
            nutrient blank when you do not have a verified value: blank is honest,
            an invented value is not.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <section className="space-y-2.5">
            <p className="label-xs">Identity</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Food name</Label>
                <Input
                  className="soft-input"
                  value={String(form.name)}
                  onChange={set("name")}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>English name</Label>
                <Input
                  className="soft-input"
                  value={String(form.english_name)}
                  onChange={set("english_name")}
                />
              </div>
              <div className="space-y-1">
                <Label>Food code (original)</Label>
                <Input
                  className="soft-input"
                  value={String(form.food_code)}
                  onChange={set("food_code")}
                  placeholder="Keep the source code unchanged"
                />
              </div>
              <div className="space-y-1">
                <Label>Local / Chichewa names</Label>
                <Input
                  className="soft-input"
                  value={String(form.local_names)}
                  onChange={set("local_names")}
                  placeholder="e.g. Nsima, phale"
                />
              </div>
              <div className="space-y-1">
                <Label>Regional names</Label>
                <Input
                  className="soft-input"
                  value={String(form.regional_names)}
                  onChange={set("regional_names")}
                />
              </div>
              <div className="space-y-1">
                <Label>Seasonal availability</Label>
                <Input
                  className="soft-input"
                  value={String(form.seasonality)}
                  onChange={set("seasonality")}
                  placeholder="e.g. December–April"
                />
              </div>
              <div className="space-y-1">
                <Label>Market price (MWK per kg edible portion)</Label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  className="soft-input"
                  value={String(form.market_price_mwk_per_kg)}
                  onChange={set("market_price_mwk_per_kg")}
                  placeholder="Optional; use a local market quote"
                />
              </div>
              <div className="space-y-1">
                <Label>Market / price source</Label>
                <Input
                  className="soft-input"
                  value={String(form.market_price_source)}
                  onChange={set("market_price_source")}
                  placeholder="e.g. Limbe market"
                />
              </div>
              <div className="space-y-1">
                <Label>Price checked on</Label>
                <Input
                  type="date"
                  className="soft-input"
                  value={String(form.market_price_date)}
                  onChange={set("market_price_date")}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Textarea
                className="min-h-[56px]"
                value={String(form.description)}
                onChange={set("description")}
              />
            </div>
          </section>

          <section className="space-y-2.5">
            <p className="label-xs">Classification</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Food group</Label>
                <Select
                  value={String(form.food_group)}
                  onValueChange={setValue("food_group")}
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FOOD_GROUPS.map((group) => (
                      <SelectItem key={group.value} value={group.value}>
                        {group.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Preparation state</Label>
                <Select
                  value={String(form.preparation_state)}
                  onValueChange={setValue("preparation_state")}
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PREPARATION_STATES.map((state) => (
                      <SelectItem key={state.value} value={state.value}>
                        {state.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Edible portion (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  className="soft-input"
                  value={String(form.edible_portion_percent)}
                  onChange={set("edible_portion_percent")}
                />
              </div>
              <div className="space-y-1">
                <Label>Density (g/ml)</Label>
                <Input
                  type="number"
                  step="0.001"
                  className="soft-input"
                  value={String(form.density_g_per_ml)}
                  onChange={set("density_g_per_ml")}
                  placeholder="Only if measured"
                />
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between">
              <p className="label-xs">Nutrients per 100 g</p>
              <span className="text-[10.5px] text-muted-foreground">
                blank = not recorded
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {NUTRIENTS.map((nutrient) => (
                <div key={nutrient.key} className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">
                    {nutrient.label} ({nutrient.unit})
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    className="h-9 rounded-lg"
                    value={String(form[nutrient.key] ?? "")}
                    onChange={set(nutrient.key)}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2.5">
            <p className="label-xs">Source, quality and attribution</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Data quality</Label>
                <Select
                  value={String(form.data_quality)}
                  onValueChange={setValue("data_quality")}
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DATA_QUALITY.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Provenance</Label>
                <Select
                  value={String(form.provenance)}
                  onValueChange={setValue("provenance")}
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROVENANCE.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Source</Label>
                <Input
                  className="soft-input"
                  value={String(form.source)}
                  onChange={set("source")}
                  placeholder="e.g. MAFOODS 2019"
                />
              </div>
              <div className="space-y-1">
                <Label>Reference (table / page)</Label>
                <Input
                  className="soft-input"
                  value={String(form.reference)}
                  onChange={set("reference")}
                />
              </div>
              <div className="space-y-1">
                <Label>Source link</Label>
                <Input
                  className="soft-input"
                  value={String(form.source_url)}
                  onChange={set("source_url")}
                  placeholder="https://"
                />
              </div>
              <div className="space-y-1">
                <Label>Year</Label>
                <Input
                  type="number"
                  className="soft-input"
                  value={String(form.year)}
                  onChange={set("year")}
                />
              </div>
              <div className="space-y-1">
                <Label>Dataset edition</Label>
                <Input
                  className="soft-input"
                  value={String(form.dataset_edition)}
                  onChange={set("dataset_edition")}
                />
              </div>
              <div className="space-y-1">
                <Label>Dataset version</Label>
                <Input
                  className="soft-input"
                  value={String(form.dataset_version)}
                  onChange={set("dataset_version")}
                />
              </div>
            </div>
            {form.provenance === "local_extension" ? (
              <p className="rounded-lg bg-violet-50 px-2.5 py-2 text-[11.5px] text-violet-900">
                Local extensions are labelled as unverified until an administrator
                reviews them, and are never presented as official MAFOODS values.
              </p>
            ) : null}
          </section>

          <section className="space-y-2.5">
            <p className="label-xs">Photo and notes</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-[12px] font-medium">
                <Upload className="h-3.5 w-3.5" />
                {uploading
                  ? "Uploading…"
                  : form.image_url
                    ? "Replace photo"
                    : "Upload photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={uploadPhoto}
                />
              </label>
              {form.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={String(form.image_url)}
                  alt=""
                  className="h-12 w-12 rounded-lg object-cover"
                />
              ) : null}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Photo credit / licence</Label>
                <Input
                  className="soft-input"
                  value={String(form.image_credit)}
                  onChange={set("image_credit")}
                  placeholder="Only upload images you may use"
                />
              </div>
              <div className="space-y-1">
                <Label>Household measure note</Label>
                <Input
                  className="soft-input"
                  value={String(form.household_measure)}
                  onChange={set("household_measure")}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea
                className="min-h-[56px]"
                value={String(form.notes)}
                onChange={set("notes")}
              />
            </div>
          </section>

          {editing ? (
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">
                Reason for this revision (kept in the history)
              </Label>
              <Input
                className="h-9 rounded-lg"
                value={changeNote}
                onChange={(event) => setChangeNote(event.target.value)}
                placeholder="e.g. Corrected iron value against MAFOODS table 3"
              />
            </div>
          ) : null}

          <label className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3">
            <Checkbox
              checked={!!form.verified}
              onCheckedChange={(value) =>
                setForm((current) => ({ ...current, verified: !!value }))
              }
              className="mt-0.5"
            />
            <span className="text-[12px] leading-relaxed">
              I have checked these values against the cited source and mark this
              entry as verified.
            </span>
          </label>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save food"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
