"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Plus, ShieldAlert } from "lucide-react";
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
import { api } from "@/lib/entities";
import {
  FOOD_GROUPS,
  MAFOODS_RETAINED_NUTRIENTS,
  NUTRIENT_MAP,
} from "@/lib/nutrients";

const COOKING_METHODS = [
  "boiled",
  "steamed",
  "fried",
  "baked",
  "roasted",
  "simmered",
] as const;

type Factor = {
  id: string;
  name: string;
  factor: number;
  nutrient_code?: string;
  food_id?: string | null;
  food_group?: string | null;
  cooking_method: string;
  retains_cooking_liquid?: boolean | null;
  source: string;
  source_version: string;
  source_reference?: string | null;
  status: string;
  notes?: string | null;
};

type DraftForm = {
  name: string;
  percent: string;
  nutrient_code: string;
  food_group: string;
  cooking_method: string;
  retains_cooking_liquid: string;
  source: string;
  source_version: string;
  source_reference: string;
  notes: string;
  status: "draft" | "pending_review";
};

const emptyDraft = (): DraftForm => ({
  name: "",
  percent: "",
  nutrient_code: MAFOODS_RETAINED_NUTRIENTS[0],
  food_group: "",
  cooking_method: "boiled",
  retains_cooking_liquid: "any",
  source: "",
  source_version: "",
  source_reference: "",
  notes: "",
  status: "pending_review",
});

function FactorList({
  title,
  kind,
  factors,
}: {
  title: string;
  kind: "YieldFactor" | "RetentionFactor";
  factors: Factor[];
}) {
  const queryClient = useQueryClient();
  async function review(id: string, status: "approved" | "rejected") {
    try {
      await api.entities[kind].update(id, { status });
      await queryClient.invalidateQueries({
        queryKey: [
          kind === "YieldFactor" ? "yield-factors" : "retention-factors",
        ],
      });
      toast.success(
        status === "approved" ? "Factor approved" : "Factor rejected",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not review factor",
      );
    }
  }

  return (
    <section className="surface space-y-3 p-4">
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="text-[11px] text-muted-foreground">
          Only approved factors can affect a recipe. Values are stored as
          decimal factors.
        </p>
      </div>
      {factors.length ? (
        <div className="space-y-2">
          {factors.map((factor) => (
            <div
              key={factor.id}
              className="rounded-xl border border-border/70 p-3 text-[12px]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {factor.name} · {Math.round(factor.factor * 100)}%
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    {factor.nutrient_code ? `${factor.nutrient_code} · ` : ""}
                    {factor.cooking_method}
                    {factor.food_group ? ` · ${factor.food_group}` : ""}
                    {" · "}
                    {factor.source} ({factor.source_version})
                  </p>
                </div>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                  {factor.status.replace("_", " ")}
                </span>
              </div>
              {factor.status !== "approved" ? (
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => review(factor.id, "approved")}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => review(factor.id, "rejected")}
                  >
                    Reject
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border p-4 text-[12px] text-muted-foreground">
          No factors yet. Enter a sourced value below — never invent percentages
          from memory.
        </div>
      )}
    </section>
  );
}

function CreateFactorForm({
  kind,
}: {
  kind: "YieldFactor" | "RetentionFactor";
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<DraftForm>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const isRetention = kind === "RetentionFactor";

  async function submit() {
    if (!form.name.trim() || !form.source.trim() || !form.source_version.trim()) {
      toast.error("Name, source and source version are required.");
      return;
    }
    const percent = Number(form.percent);
    if (!Number.isFinite(percent) || percent < 0) {
      toast.error("Enter a valid factor percentage.");
      return;
    }
    if (isRetention && (percent < 0 || percent > 100)) {
      toast.error("Retention factors must be between 0% and 100%.");
      return;
    }

    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        factor: percent / 100,
        cooking_method: form.cooking_method,
        food_group: form.food_group || undefined,
        source: form.source.trim(),
        source_version: form.source_version.trim(),
        source_reference: form.source_reference.trim() || undefined,
        notes: form.notes.trim() || undefined,
        status: form.status,
      };
      if (isRetention) {
        payload.nutrient_code = form.nutrient_code;
        payload.retains_cooking_liquid =
          form.retains_cooking_liquid === "any"
            ? undefined
            : form.retains_cooking_liquid === "yes";
      }
      await api.entities[kind].create(payload);
      await queryClient.invalidateQueries({
        queryKey: [isRetention ? "retention-factors" : "yield-factors"],
      });
      setForm(emptyDraft());
      toast.success(
        form.status === "pending_review"
          ? "Factor submitted for review"
          : "Draft factor saved",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not create factor",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Plus className="h-4 w-4 text-primary" />
        <h2 className="text-[15px] font-semibold">
          Add {isRetention ? "retention" : "yield"} factor
        </h2>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label>Name</Label>
          <Input
            className="soft-input"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder={
              isRetention
                ? "e.g. Boiled leafy greens — vitamin C"
                : "e.g. Boiled legumes — average yield"
            }
          />
        </div>
        <div className="space-y-1">
          <Label>Factor (%)</Label>
          <Input
            type="number"
            min="0"
            max={isRetention ? "100" : undefined}
            className="soft-input"
            value={form.percent}
            onChange={(e) =>
              setForm((f) => ({ ...f, percent: e.target.value }))
            }
            placeholder="e.g. 85"
          />
        </div>
        <div className="space-y-1">
          <Label>Cooking method</Label>
          <Select
            value={form.cooking_method}
            onValueChange={(value) =>
              setForm((f) => ({ ...f, cooking_method: value }))
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COOKING_METHODS.map((method) => (
                <SelectItem key={method} value={method}>
                  {method}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isRetention ? (
          <div className="space-y-1">
            <Label>Nutrient</Label>
            <Select
              value={form.nutrient_code}
              onValueChange={(value) =>
                setForm((f) => ({ ...f, nutrient_code: value }))
              }
            >
              <SelectTrigger className="soft-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MAFOODS_RETAINED_NUTRIENTS.map((key) => (
                  <SelectItem key={key} value={key}>
                    {NUTRIENT_MAP[key].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="space-y-1">
          <Label>Food group scope (optional)</Label>
          <Select
            value={form.food_group || "any"}
            onValueChange={(value) =>
              setForm((f) => ({
                ...f,
                food_group: value === "any" ? "" : value,
              }))
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any / unscoped</SelectItem>
              {FOOD_GROUPS.map((group) => (
                <SelectItem key={group.value} value={group.value}>
                  {group.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isRetention ? (
          <div className="space-y-1">
            <Label>Cooking liquid retained?</Label>
            <Select
              value={form.retains_cooking_liquid}
              onValueChange={(value) =>
                setForm((f) => ({ ...f, retains_cooking_liquid: value }))
              }
            >
              <SelectTrigger className="soft-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Not specified</SelectItem>
                <SelectItem value="yes">Yes</SelectItem>
                <SelectItem value="no">No</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="space-y-1">
          <Label>Source</Label>
          <Input
            className="soft-input"
            value={form.source}
            onChange={(e) =>
              setForm((f) => ({ ...f, source: e.target.value }))
            }
            placeholder="Published table or guideline"
          />
        </div>
        <div className="space-y-1">
          <Label>Source version</Label>
          <Input
            className="soft-input"
            value={form.source_version}
            onChange={(e) =>
              setForm((f) => ({ ...f, source_version: e.target.value }))
            }
            placeholder="e.g. 2019 edition"
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Source reference (optional)</Label>
          <Input
            className="soft-input"
            value={form.source_reference}
            onChange={(e) =>
              setForm((f) => ({ ...f, source_reference: e.target.value }))
            }
            placeholder="Page, table or citation"
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Notes</Label>
          <Textarea
            className="min-h-[56px]"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Applicability limits, food matches, liquid handling"
          />
        </div>
        <div className="space-y-1">
          <Label>Submit as</Label>
          <Select
            value={form.status}
            onValueChange={(value) =>
              setForm((f) => ({
                ...f,
                status: value as DraftForm["status"],
              }))
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending_review">Pending review</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button size="sm" onClick={submit} disabled={busy}>
        <Plus className="h-3.5 w-3.5" />
        {busy ? "Saving…" : "Save factor"}
      </Button>
    </section>
  );
}

export default function RecipeFactorsPage() {
  const yields = useQuery({
    queryKey: ["yield-factors"],
    queryFn: () => api.entities.YieldFactor.list() as Promise<Factor[]>,
  });
  const retentions = useQuery({
    queryKey: ["retention-factors"],
    queryFn: () => api.entities.RetentionFactor.list() as Promise<Factor[]>,
  });

  return (
    <div className="space-y-4">
      <div className="surface flex gap-3 p-4 text-[12px]">
        <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" />
        <p>
          Do not create a factor from memory. Record its published source and
          version, then send it for review. A factor must match the selected
          food scope and cooking method before the recipe calculator can apply
          it.
        </p>
      </div>
      <CreateFactorForm kind="YieldFactor" />
      <CreateFactorForm kind="RetentionFactor" />
      <FactorList
        title="Yield factors"
        kind="YieldFactor"
        factors={yields.data ?? []}
      />
      <FactorList
        title="Nutrient-retention factors"
        kind="RetentionFactor"
        factors={retentions.data ?? []}
      />
    </div>
  );
}
