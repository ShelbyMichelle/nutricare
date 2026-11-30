"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/entities";

type Factor = { id: string; name: string; factor: number; nutrient_code?: string; cooking_method: string; source: string; source_version: string; status: string; notes?: string | null };

function FactorList({ title, kind, factors }: { title: string; kind: "YieldFactor" | "RetentionFactor"; factors: Factor[] }) {
  const queryClient = useQueryClient();
  async function review(id: string, status: "approved" | "rejected") {
    try {
      await api.entities[kind].update(id, { status });
      await queryClient.invalidateQueries({ queryKey: [kind === "YieldFactor" ? "yield-factors" : "retention-factors"] });
      toast.success(status === "approved" ? "Factor approved" : "Factor rejected");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not review factor"); }
  }
  return <section className="surface space-y-3 p-4"><div><h2 className="text-[15px] font-semibold">{title}</h2><p className="text-[11px] text-muted-foreground">Only approved factors can affect a recipe. Values are stored as decimal factors.</p></div>
    {factors.length ? <div className="space-y-2">{factors.map((factor) => <div key={factor.id} className="rounded-xl border border-border/70 p-3 text-[12px]"><div className="flex items-start justify-between gap-3"><div><p className="font-medium">{factor.name} · {Math.round(factor.factor * 100)}%</p><p className="mt-0.5 text-muted-foreground">{factor.nutrient_code ? `${factor.nutrient_code} · ` : ""}{factor.cooking_method} · {factor.source} ({factor.source_version})</p></div><span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold">{factor.status.replace("_", " ")}</span></div>
      {factor.status !== "approved" ? <div className="mt-2 flex gap-2"><Button size="sm" onClick={() => review(factor.id, "approved")}><CheckCircle2 className="h-3.5 w-3.5" /> Approve</Button><Button size="sm" variant="outline" onClick={() => review(factor.id, "rejected")}>Reject</Button></div> : null}</div>)}</div> : <div className="rounded-xl border border-dashed border-border p-4 text-[12px] text-muted-foreground">No factors have been entered. Add source data through the factor API only after a dietitian has confirmed the food-category match.</div>}</section>;
}

export default function RecipeFactorsPage() {
  const yields = useQuery({ queryKey: ["yield-factors"], queryFn: () => api.entities.YieldFactor.list() as Promise<Factor[]> });
  const retentions = useQuery({ queryKey: ["retention-factors"], queryFn: () => api.entities.RetentionFactor.list() as Promise<Factor[]> });
  return <div className="space-y-4"><div className="surface flex gap-3 p-4 text-[12px]"><ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" /><p>Do not create a factor from memory. Record its published source and version, then send it for review. A factor must match the selected food scope and cooking method.</p></div><FactorList title="Yield factors" kind="YieldFactor" factors={yields.data ?? []} /><FactorList title="Nutrient-retention factors" kind="RetentionFactor" factors={retentions.data ?? []} /></div>;
}
