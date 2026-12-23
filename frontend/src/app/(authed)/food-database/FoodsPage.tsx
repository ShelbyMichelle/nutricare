"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Database, Download, FileUp, Plus, Search, X } from "lucide-react";
import FoodCard from "@/components/foods/FoodCard";
import FoodCompareDialog from "@/components/foods/FoodCompareDialog";
import FoodDetailDialog from "@/components/foods/FoodDetailDialog";
import FoodFormDialog from "@/components/foods/FoodFormDialog";
import FoodImportDialog from "@/components/foods/FoodImportDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFoodLibrary } from "@/hooks/useFoodLibrary";
import { useWorkspace } from "@/hooks/useWorkspace";
import {
  FOOD_GROUPS,
  MAFOODS,
  NUTRIENTS,
  foodCompleteness,
  isMissing,
  labelOf,
  type FoodRecord,
} from "@/lib/nutrients";
import { cn } from "@/lib/utils";

const QUALITY_FILTERS = [
  { value: "all", label: "All entries" },
  { value: "verified", label: "Verified only" },
  { value: "pending", label: "Awaiting values or review" },
  { value: "local", label: "Local extensions" },
] as const;

export default function FoodsPage() {
  const { isAdmin, user } = useWorkspace();
  const { foods, portionsByFood, isLoading } = useFoodLibrary();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("all");
  const [quality, setQuality] = useState("all");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FoodRecord | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return foods.filter((food) => {
      const haystack = [
        food.name,
        food.english_name,
        food.local_names,
        food.food_code,
        food.regional_names,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchTerm = !term || haystack.includes(term);
      const matchGroup = group === "all" || food.food_group === group;
      const recorded = foodCompleteness(food).recorded;
      const matchQuality =
        quality === "all" ||
        (quality === "verified" && food.verified) ||
        (quality === "pending" && (!food.verified || recorded === 0)) ||
        (quality === "local" && food.provenance === "local_extension");
      return matchTerm && matchGroup && matchQuality;
    });
  }, [foods, search, group, quality]);

  const active = foods.find((f) => f.id === activeId) ?? null;
  const compareFoods = compareIds
    .map((id) => foods.find((f) => f.id === id))
    .filter((f): f is FoodRecord => Boolean(f));
  const pendingCount = foods.filter((f) => isMissing(f.energy_kcal)).length;

  function exportFiltered() {
    const escape = (value: unknown) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;
    const header = [
      "Food code",
      "Food name",
      "English name",
      "Local names",
      "Food group",
      "Preparation state",
      "Data quality",
      "Provenance",
      "Verified",
      "Source",
      "Reference",
      "Year",
      "Dataset edition",
      "Dataset version",
      ...NUTRIENTS.map((n) => `${n.label} (${n.unit})`),
    ];
    const rows = filtered.map((food) =>
      [
        food.food_code,
        food.name,
        food.english_name,
        food.local_names,
        labelOf(FOOD_GROUPS, food.food_group, ""),
        food.preparation_state,
        food.data_quality,
        food.provenance,
        food.verified ? "yes" : "no",
        food.source,
        food.reference,
        food.year,
        food.dataset_edition,
        food.dataset_version,
        ...NUTRIENTS.map((n) => (isMissing(food[n.key]) ? "" : food[n.key])),
      ]
        .map(escape)
        .join(","),
    );
    const blob = new Blob([[header.map(escape).join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "officialcare-food-composition.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function toggleCompare(food: FoodRecord) {
    setCompareIds((ids) =>
      ids.includes(food.id)
        ? ids.filter((id) => id !== food.id)
        : [...ids, food.id].slice(-4),
    );
  }

  return (
    <div className="space-y-4">
      <header className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="label-xs">Malawi food composition</p>
            <h1 className="mt-1 text-[24px] font-semibold leading-tight sm:text-[28px]">
              Food database
            </h1>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={exportFiltered}
                disabled={!filtered.length}
              >
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setImportOpen(true)}
              >
                <FileUp className="h-3.5 w-3.5" /> Import
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add food
              </Button>
            </div>
          )}
        </div>
        <p className="max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">
          {foods.length} entries. Values are per 100 g edible portion,
          attributed to their source. Nothing is estimated: a blank nutrient is
          shown as not recorded, never as zero.
        </p>
      </header>

      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-11 rounded-xl pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, Chichewa name, code or regional name"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground hover:bg-accent"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="-mx-1 overflow-x-auto scrollbar-slim">
          <div className="flex min-w-max gap-1.5 px-1">
            <Chip active={group === "all"} onClick={() => setGroup("all")}>
              All groups
            </Chip>
            {FOOD_GROUPS.map((g) => (
              <Chip
                key={g.value}
                active={group === g.value}
                onClick={() => setGroup(g.value)}
              >
                {g.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={quality}
            onValueChange={(v) => setQuality(v ?? "all")}
          >
            <SelectTrigger className="h-9 w-[210px] rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {QUALITY_FILTERS.map((q) => (
                <SelectItem key={q.value} value={q.value}>
                  {q.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-[11.5px] text-muted-foreground">
            {filtered.length} shown
          </span>
        </div>
      </div>

      {pendingCount > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-900">
          <Database className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            {pendingCount} entr{pendingCount === 1 ? "y has" : "ies have"} no
            verified nutrient values yet. Review imported MAFOODS records
            {isAdmin ? " in Admin → Food data" : ""} or ask an administrator
            to verify values against the cited table.
          </p>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="surface h-44 animate-pulse" />
          ))}
        </div>
      ) : filtered.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((food) => (
            <FoodCard
              key={food.id}
              food={food}
              onOpen={() => setActiveId(food.id)}
              compare={compareIds.includes(food.id)}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      ) : (
        <div className="surface px-5 py-12 text-center">
          <p className="text-[14px] font-semibold">
            No food matches those filters
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[12.5px] text-muted-foreground">
            Clear the search or choose another group. Administrators can add
            local foods and import an authorised composition table.
          </p>
        </div>
      )}

      {compareIds.length > 0 && (
        <div className="sticky bottom-3 z-10 flex items-center justify-between gap-2 rounded-2xl border border-border bg-card/95 px-3 py-2 shadow-lg backdrop-blur">
          <span className="text-[12px] font-medium">
            {compareIds.length} selected
          </span>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              onClick={() => setCompareOpen(true)}
              disabled={compareIds.length < 2}
            >
              Compare
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCompareIds([])}>
              Clear
            </Button>
          </div>
        </div>
      )}

      <p className="rounded-xl bg-secondary/60 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
        Source attribution: {MAFOODS.title}, {MAFOODS.publisher}. {MAFOODS.note}
      </p>

      <FoodDetailDialog
        food={active}
        open={!!active}
        onOpenChange={(open) => !open && setActiveId(null)}
        portions={active ? (portionsByFood[active.id] ?? []) : []}
        isAdmin={isAdmin}
        onEdit={(food) => {
          setEditing(food);
          setFormOpen(true);
          setActiveId(null);
        }}
        onChanged={() => {}}
      />

      <FoodCompareDialog
        foods={compareFoods}
        open={compareOpen}
        onOpenChange={setCompareOpen}
      />

      {formOpen && (
        <FoodFormDialog
          food={editing}
          open={formOpen}
          onOpenChange={(open) => {
            setFormOpen(open);
            if (!open) setEditing(null);
          }}
          onSaved={() => setEditing(null)}
          verifiedBy={user?.email}
        />
      )}

      {isAdmin && (
        <FoodImportDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          existingFoods={foods}
          verifiedBy={user?.email}
        />
      )}
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
