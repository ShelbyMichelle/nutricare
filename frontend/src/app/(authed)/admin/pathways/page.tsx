"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/hooks/useWorkspace";
import { CLINICAL_MODULES } from "@/lib/clinical-modules";
import { api } from "@/lib/entities";
import { FOOD_GROUPS } from "@/lib/nutrients";

type Pathway = {
  id: string;
  module_key: string;
  name: string;
  description?: string | null;
  active?: boolean;
  day_count?: number;
  food_group_rules?: {
    required?: string[];
    prefer?: string[];
    avoid?: string[];
  };
  nutrient_caps?: Record<string, { min?: number; max?: number }>;
  flags?: Record<string, boolean | undefined>;
  notes?: string | null;
};

function asArray<T>(res: T[] | { items?: T[] } | null | undefined): T[] {
  if (Array.isArray(res)) return res;
  return res?.items ?? [];
}

const CAP_KEYS = [
  "energy_kcal",
  "protein_g",
  "fibre_g",
  "sodium_mg",
  "potassium_mg",
  "phosphorus_mg",
  "iron_mg",
  "calcium_mg",
] as const;

function emptyForm() {
  return {
    module_key: CLINICAL_MODULES[0]?.key ?? "diabetes",
    name: "",
    description: "",
    day_count: "1",
    prefer: "",
    avoid: "",
    required: "",
    notes: "",
    caps: Object.fromEntries(CAP_KEYS.map((key) => [key, { min: "", max: "" }])) as Record<
      string,
      { min: string; max: string }
    >,
    low_sodium: false,
    soft_texture: false,
    high_energy: false,
  };
}

function parseList(value: string) {
  return value
    .split(/[,;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export default function PathwaysAdminPage() {
  const { isAdmin, loading } = useWorkspace();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Pathway | null>(null);
  const [form, setForm] = useState(emptyForm);

  const pathways = useQuery({
    queryKey: ["condition-pathways", "admin"],
    enabled: isAdmin,
    queryFn: async () =>
      asArray(
        await api.entities.ConditionPathway.list("-updated_at"),
      ) as Pathway[],
  });

  const moduleLabel = useMemo(
    () =>
      Object.fromEntries(CLINICAL_MODULES.map((module) => [module.key, module.name])),
    [],
  );

  function loadIntoForm(pathway: Pathway) {
    setEditing(pathway);
    setForm({
      module_key: pathway.module_key,
      name: pathway.name,
      description: pathway.description ?? "",
      day_count: String(pathway.day_count ?? 1),
      prefer: (pathway.food_group_rules?.prefer ?? []).join(", "),
      avoid: (pathway.food_group_rules?.avoid ?? []).join(", "),
      required: (pathway.food_group_rules?.required ?? []).join(", "),
      notes: pathway.notes ?? "",
      caps: Object.fromEntries(
        CAP_KEYS.map((key) => [
          key,
          {
            min:
              pathway.nutrient_caps?.[key]?.min != null
                ? String(pathway.nutrient_caps[key]!.min)
                : "",
            max:
              pathway.nutrient_caps?.[key]?.max != null
                ? String(pathway.nutrient_caps[key]!.max)
                : "",
          },
        ]),
      ),
      low_sodium: !!pathway.flags?.low_sodium,
      soft_texture: !!pathway.flags?.soft_texture,
      high_energy: !!pathway.flags?.high_energy,
    });
  }

  function buildPayload() {
    const nutrient_caps: Record<string, { min?: number; max?: number }> = {};
    for (const key of CAP_KEYS) {
      const min = form.caps[key].min === "" ? undefined : Number(form.caps[key].min);
      const max = form.caps[key].max === "" ? undefined : Number(form.caps[key].max);
      if (min != null || max != null) {
        nutrient_caps[key] = {
          ...(min != null && Number.isFinite(min) ? { min } : {}),
          ...(max != null && Number.isFinite(max) ? { max } : {}),
        };
      }
    }
    return {
      module_key: form.module_key,
      name: form.name.trim(),
      description: form.description.trim() || null,
      day_count: Math.min(7, Math.max(1, Number(form.day_count) || 1)),
      food_group_rules: {
        required: parseList(form.required),
        prefer: parseList(form.prefer),
        avoid: parseList(form.avoid),
      },
      nutrient_caps,
      flags: {
        low_sodium: form.low_sodium,
        soft_texture: form.soft_texture,
        high_energy: form.high_energy,
      },
      notes: form.notes.trim() || null,
    };
  }

  async function save() {
    if (!form.name.trim()) {
      toast.error("Name is required");
      return;
    }
    setCreating(true);
    try {
      const payload = buildPayload();
      if (editing) {
        await api.entities.ConditionPathway.update(editing.id, payload);
        toast.success("Pathway updated");
      } else {
        await api.entities.ConditionPathway.create({
          ...payload,
          active: true,
          day_templates: [],
        });
        toast.success("Pathway created");
      }
      setEditing(null);
      setForm(emptyForm());
      void queryClient.invalidateQueries({ queryKey: ["condition-pathways"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save pathway",
      );
    } finally {
      setCreating(false);
    }
  }

  async function setActive(pathway: Pathway, active: boolean) {
    setBusyId(pathway.id);
    try {
      await api.entities.ConditionPathway.update(pathway.id, { active });
      void queryClient.invalidateQueries({ queryKey: ["condition-pathways"] });
      toast.success(active ? "Activated" : "Deactivated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update pathway",
      );
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <div className="surface h-40 animate-pulse" />;
  if (!isAdmin) return null;

  return (
    <div className="space-y-4">
      <header>
        <p className="label-xs">Clinical reference</p>
        <h1 className="mt-1 text-[22px] font-semibold">Condition pathways</h1>
        <p className="mt-1 max-w-2xl text-[12.5px] text-muted-foreground">
          Persist multi-day templates, food-group rules and hard nutrient caps
          used by the meal planner. Counselling copy stays on Clinical modules.
        </p>
      </header>

      <section className="surface space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold">
            {editing ? "Edit pathway" : "Add pathway"}
          </h2>
          {editing ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(null);
                setForm(emptyForm());
              }}
            >
              Cancel edit
            </Button>
          ) : null}
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Module</Label>
            <Select
              value={form.module_key}
              onValueChange={(value) =>
                setForm((current) => ({ ...current, module_key: value }))
              }
            >
              <SelectTrigger className="soft-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CLINICAL_MODULES.map((module) => (
                  <SelectItem key={module.key} value={module.key}>
                    {module.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Days (1–7)</Label>
            <Input
              className="soft-input"
              type="number"
              min={1}
              max={7}
              value={form.day_count}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  day_count: event.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Name</Label>
            <Input
              className="soft-input"
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Description</Label>
            <Textarea
              className="min-h-[64px]"
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Required groups</Label>
            <Input
              className="soft-input"
              value={form.required}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  required: event.target.value,
                }))
              }
              placeholder={FOOD_GROUPS.map((g) => g.value).slice(0, 4).join(", ")}
            />
          </div>
          <div className="space-y-1">
            <Label>Prefer groups</Label>
            <Input
              className="soft-input"
              value={form.prefer}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  prefer: event.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Avoid groups</Label>
            <Input
              className="soft-input"
              value={form.avoid}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  avoid: event.target.value,
                }))
              }
            />
          </div>
        </div>

        <div>
          <p className="label-xs mb-1.5">Hard nutrient caps (per day average)</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {CAP_KEYS.map((key) => (
              <div
                key={key}
                className="flex items-center gap-2 rounded-lg border border-border/70 px-2 py-1.5"
              >
                <span className="w-28 shrink-0 text-[11px] text-muted-foreground">
                  {key}
                </span>
                <Input
                  className="h-8"
                  placeholder="min"
                  value={form.caps[key].min}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      caps: {
                        ...current.caps,
                        [key]: { ...current.caps[key], min: event.target.value },
                      },
                    }))
                  }
                />
                <Input
                  className="h-8"
                  placeholder="max"
                  value={form.caps[key].max}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      caps: {
                        ...current.caps,
                        [key]: { ...current.caps[key], max: event.target.value },
                      },
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-[12px]">
          {(
            [
              ["low_sodium", "Low sodium"],
              ["soft_texture", "Soft texture"],
              ["high_energy", "High energy"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form[key]}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    [key]: event.target.checked,
                  }))
                }
              />
              {label}
            </label>
          ))}
        </div>

        <div className="space-y-1">
          <Label>Notes</Label>
          <Textarea
            className="min-h-[56px]"
            value={form.notes}
            onChange={(event) =>
              setForm((current) => ({ ...current, notes: event.target.value }))
            }
          />
        </div>

        <Button size="sm" disabled={creating} onClick={() => void save()}>
          {creating ? "Saving…" : editing ? "Update pathway" : "Create pathway"}
        </Button>
      </section>

      <section className="surface p-4">
        <h2 className="text-[14px] font-semibold">
          {(pathways.data ?? []).length} pathway
          {(pathways.data ?? []).length === 1 ? "" : "s"}
        </h2>
        <ul className="mt-2 divide-y divide-border/70">
          {(pathways.data ?? []).map((pathway) => (
            <li
              key={pathway.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12px]"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {pathway.name}
                  <span className="ml-1.5 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold">
                    {pathway.active === false ? "inactive" : "active"}
                  </span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {moduleLabel[pathway.module_key] ?? pathway.module_key}
                  {" · "}
                  {pathway.day_count ?? 1} day
                  {(pathway.day_count ?? 1) === 1 ? "" : "s"}
                  {pathway.description ? ` · ${pathway.description}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => loadIntoForm(pathway)}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === pathway.id}
                  onClick={() =>
                    void setActive(pathway, pathway.active === false)
                  }
                >
                  {pathway.active === false ? "Activate" : "Deactivate"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
