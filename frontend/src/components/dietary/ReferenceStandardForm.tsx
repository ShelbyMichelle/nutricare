"use client";

import { FormEvent, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { NUTRIENTS, metaOf } from "@/lib/nutrients";

const DEFAULT_KEYS = [
  "energy_kcal",
  "protein_g",
  "carb_g",
  "fat_g",
  "fibre_g",
  "iron_mg",
  "zinc_mg",
  "calcium_mg",
  "vitamin_a_ug",
  "vitamin_c_mg",
  "folate_ug",
  "sodium_mg",
] as const;

export type ReferenceStandardDraft = {
  id: string;
  name?: string | null;
  applies_to?: string | null;
  source?: string | null;
  source_url?: string | null;
  notes?: string | null;
  values?: Array<{ key?: string; amount?: number; unit?: string }> | null;
  active?: boolean | null;
};

type FormState = {
  name: string;
  applies_to: string;
  source: string;
  source_url: string;
  notes: string;
  values: Array<{ key: string; amount: string }>;
};

function emptyForm(): FormState {
  return {
    name: "",
    applies_to: "",
    source: "",
    source_url: "",
    notes: "",
    values: DEFAULT_KEYS.map((key) => ({ key, amount: "" })),
  };
}

function formFromInitial(initial?: ReferenceStandardDraft | null): FormState {
  if (!initial) return emptyForm();
  const values =
    Array.isArray(initial.values) && initial.values.length
      ? initial.values.map((row) => ({
          key: String(row.key ?? "energy_kcal"),
          amount:
            row.amount === undefined || row.amount === null
              ? ""
              : String(row.amount),
        }))
      : DEFAULT_KEYS.map((key) => ({ key, amount: "" }));
  return {
    name: String(initial.name ?? ""),
    applies_to: String(initial.applies_to ?? ""),
    source: String(initial.source ?? ""),
    source_url: String(initial.source_url ?? ""),
    notes: String(initial.notes ?? ""),
    values,
  };
}

type ReferenceStandardFormProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
  /** When set, the dialog updates this standard instead of creating. */
  initial?: ReferenceStandardDraft | null;
};

/** Professional-entered reference values, always with their citation. */
export default function ReferenceStandardForm({
  open,
  onOpenChange,
  onSaved,
  initial = null,
}: ReferenceStandardFormProps) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<FormState>(() => formFromInitial(initial));
  const editingId = initial?.id ?? null;

  useEffect(() => {
    if (open) setForm(formFromInitial(initial));
  }, [open, initial]);

  const set =
    (key: "name" | "applies_to" | "source" | "source_url" | "notes") =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));

  function updateValue(index: number, patch: { key?: string; amount?: string }) {
    setForm((current) => ({
      ...current,
      values: current.values.map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim() || !form.source.trim()) {
      toast.error("A name and a citation for the reference values are required.");
      return;
    }

    const values = form.values
      .filter(
        (row) =>
          row.key && row.amount !== "" && Number.isFinite(Number(row.amount)),
      )
      .map((row) => ({
        key: row.key,
        amount: Number(row.amount),
        unit: metaOf(row.key).unit,
      }));

    if (!values.length) {
      toast.error("Enter at least one reference value.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      applies_to: form.applies_to || undefined,
      source: form.source.trim(),
      source_url: form.source_url || undefined,
      notes: form.notes || undefined,
      values,
    };

    setBusy(true);
    try {
      if (editingId) {
        await api.entities.ReferenceStandard.update(editingId, payload);
        toast.success("Reference standard updated");
      } else {
        await api.entities.ReferenceStandard.create({
          ...payload,
          active: true,
        });
        toast.success("Reference standard saved");
      }
      await queryClient.invalidateQueries({ queryKey: ["reference-standards"] });
      onSaved?.();
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save the reference standard",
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
            {editingId ? "Edit reference standard" : "Add a reference standard"}
          </DialogTitle>
          <DialogDescription>
            Enter the requirements exactly as published, with the citation. Values
            typed here are a record of the standard you chose, not an official
            recommendation from this app.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Standard name</Label>
              <Input
                className="soft-input"
                value={form.name}
                onChange={set("name")}
                placeholder="e.g. RDA adults, national guidance 2022"
              />
            </div>
            <div className="space-y-1">
              <Label>Applies to</Label>
              <Input
                className="soft-input"
                value={form.applies_to}
                onChange={set("applies_to")}
                placeholder="e.g. women 19–50 y, not pregnant"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Citation</Label>
              <Input
                className="soft-input"
                value={form.source}
                onChange={set("source")}
                placeholder="Publisher, title, edition, year"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Citation link</Label>
              <Input
                className="soft-input"
                value={form.source_url}
                onChange={set("source_url")}
                placeholder="https://"
              />
            </div>
          </div>

          <div>
            <p className="label-xs mb-1.5">Reference values</p>
            <ul className="space-y-1.5">
              {form.values.map((row, index) => (
                <li key={`${row.key}-${index}`} className="flex items-center gap-1.5">
                  <Select
                    value={row.key}
                    onValueChange={(value) => updateValue(index, { key: value })}
                  >
                    <SelectTrigger className="h-9 flex-1 rounded-lg text-[12px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {NUTRIENTS.map((nutrient) => (
                        <SelectItem key={nutrient.key} value={nutrient.key}>
                          {nutrient.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    step="0.01"
                    className="h-9 w-24 rounded-lg"
                    value={row.amount}
                    onChange={(event) =>
                      updateValue(index, { amount: event.target.value })
                    }
                    placeholder="0"
                  />
                  <span className="w-10 text-[11px] text-muted-foreground">
                    {metaOf(row.key).unit}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        values: current.values.filter((_, i) => i !== index),
                      }))
                    }
                    className="rounded p-1.5 text-muted-foreground hover:bg-accent"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="mt-1.5"
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  values: [...current.values, { key: "energy_kcal", amount: "" }],
                }))
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add nutrient
            </Button>
          </div>

          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea
              className="min-h-[56px]"
              value={form.notes}
              onChange={set("notes")}
              placeholder="Limitations, pregnancy or illness adjustments, who approved it"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : editingId ? "Update standard" : "Save standard"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
