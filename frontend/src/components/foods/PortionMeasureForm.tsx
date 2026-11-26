"use client";

import { FormEvent, useState } from "react";
import { toast } from "sonner";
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
import { api } from "@/lib/entities";
import type { FoodRecord } from "@/lib/nutrients";

const UNIT_TYPES = [
  "cup",
  "tablespoon",
  "teaspoon",
  "slice",
  "piece",
  "ladle",
  "handful",
  "sachet",
  "other",
];

/** Administrator form: record the weighed grams behind one household measure. */
export default function PortionMeasureForm({
  food,
  onSaved,
}: {
  food: FoodRecord;
  onSaved?: () => void;
}) {
  const [form, setForm] = useState({
    measure: "",
    unit_type: "cup",
    grams: "",
    source: "",
  });
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.measure.trim() || !(Number(form.grams) > 0)) {
      toast.error("Enter the measure and the grams it weighs.");
      return;
    }
    setBusy(true);
    try {
      await api.entities.FoodPortion.create({
        food_id: food.id,
        food_name: food.name,
        measure: form.measure.trim(),
        unit_type: form.unit_type,
        grams: Number(form.grams),
        source: form.source.trim() || undefined,
        verified: true,
      });
      toast.success("Portion weight recorded");
      setForm({ measure: "", unit_type: "cup", grams: "", source: "" });
      onSaved?.();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save the measure",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-2.5 rounded-xl border border-dashed border-border p-3"
    >
      <p className="label-xs">Add a verified measure</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <Label className="text-[11px] text-muted-foreground">
            Measure as used
          </Label>
          <Input
            className="mt-1 h-9 rounded-lg"
            value={form.measure}
            onChange={(event) =>
              setForm((current) => ({ ...current, measure: event.target.value }))
            }
            placeholder="1 cup, sliced"
          />
        </div>
        <div>
          <Label className="text-[11px] text-muted-foreground">Measure type</Label>
          <Select
            value={form.unit_type}
            onValueChange={(value) =>
              setForm((current) => ({ ...current, unit_type: value }))
            }
          >
            <SelectTrigger className="mt-1 h-9 rounded-lg">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNIT_TYPES.map((unit) => (
                <SelectItem key={unit} value={unit}>
                  {unit}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-[11px] text-muted-foreground">
            Weight of one measure (g)
          </Label>
          <Input
            type="number"
            step="0.1"
            className="mt-1 h-9 rounded-lg"
            value={form.grams}
            onChange={(event) =>
              setForm((current) => ({ ...current, grams: event.target.value }))
            }
            placeholder="e.g. 158"
          />
        </div>
        <div>
          <Label className="text-[11px] text-muted-foreground">
            Where the weight came from
          </Label>
          <Input
            className="mt-1 h-9 rounded-lg"
            value={form.source}
            onChange={(event) =>
              setForm((current) => ({ ...current, source: event.target.value }))
            }
            placeholder="Weighed in clinic, n = 12"
          />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Record this only from a measured or published weight for this food. Never
        copy another food&apos;s cup weight.
      </p>
      <Button type="submit" size="sm" disabled={busy}>
        {busy ? "Saving…" : "Save measure"}
      </Button>
    </form>
  );
}
