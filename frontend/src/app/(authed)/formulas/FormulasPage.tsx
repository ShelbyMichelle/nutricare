"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Calculator, Search } from "lucide-react";
import FormulaDialog from "@/components/formulas/FormulaDialog";
import { Input } from "@/components/ui/input";
import {
  FORMULAS,
  FORMULA_CATEGORIES,
  runTests,
} from "@/lib/formulas";
import { cn } from "@/lib/utils";

export default function FormulasPage() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(
    initialCategory &&
      (FORMULA_CATEGORIES as readonly string[]).includes(initialCategory)
      ? initialCategory
      : "all",
  );
  const [status, setStatus] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const formulas = useMemo(() => {
    const term = search.trim().toLowerCase();
    return FORMULAS.filter((f) => {
      const haystack =
        `${f.name} ${f.equation} ${f.category} ${f.sourceLabel ?? ""} ${f.referenceYear ?? ""} ${f.reference ?? ""} ${f.applicability ?? ""}`.toLowerCase();
      const matchTerm = !term || haystack.includes(term);
      const matchCat = category === "all" || f.category === category;
      const matchStatus = status === "all" || f.status === status;
      return matchTerm && matchCat && matchStatus;
    });
  }, [search, category, status]);

  const availableCount = FORMULAS.filter((f) => f.status === "available").length;

  return (
    <div className="space-y-5">
      <header>
        <p className="label-xs">Knowledge base</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
          Formula library
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {availableCount} of {FORMULAS.length} formulas are implemented with a
          published source and built-in test cases. Formulas that need reference
          official tables are not yet bundled stay planned and never invent a
          value.
        </p>
      </header>

      <div className="surface space-y-3 p-3">
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, equation, source or population"
            className="h-10 rounded-xl pl-9"
            aria-label="Search formulas"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["all", ...FORMULA_CATEGORIES].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition",
                category === c
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted",
              )}
            >
              {c === "all" ? "All categories" : c}
            </button>
          ))}
          <span className="mx-1 h-6 w-px bg-border" />
          {(
            [
              { value: "all", label: "All" },
              { value: "available", label: "Available" },
              { value: "planned", label: "Planned" },
            ] as const
          ).map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setStatus(s.value)}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11.5px] font-medium transition",
                status === s.value
                  ? "bg-accent text-primary ring-1 ring-primary/20"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {formulas.map((f) => {
          const tests = runTests(f);
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setOpenId(f.id)}
              className="surface group flex flex-col p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/25"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {f.category}
                    {f.sourceLabel
                      ? ` · ${f.sourceLabel}${f.referenceYear != null ? ` ${f.referenceYear}` : ""}`
                      : ""}
                  </p>
                  <h2 className="mt-0.5 text-[15px] font-semibold leading-snug text-foreground">
                    {f.name}
                  </h2>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    f.status === "available"
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-amber-50 text-amber-800",
                  )}
                >
                  {f.status === "available" ? "Available" : "Planned"}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 font-mono text-[11px] leading-relaxed text-muted-foreground">
                {f.equation}
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Calculator className="h-3 w-3" />
                  {f.units}
                  {tests ? ` · ${tests.passed}/${tests.total} tests` : ""}
                </span>
                <span className="flex items-center gap-1 font-semibold text-primary opacity-0 transition group-hover:opacity-100">
                  Open <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </button>
          );
        })}
        {formulas.length === 0 && (
          <p className="surface col-span-full p-6 text-center text-[13px] text-muted-foreground">
            No formulas match this search.
          </p>
        )}
      </div>

      <FormulaDialog
        formulaId={openId}
        open={!!openId}
        onOpenChange={(v) => !v && setOpenId(null)}
      />
    </div>
  );
}
