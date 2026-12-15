"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  FOOD_GROUPS,
  foodCompleteness,
  labelOf,
  type FoodRecord,
} from "@/lib/nutrients";
import { foodMatchesAvoidText } from "@/lib/meal-plan-recommendations";
import { cn } from "@/lib/utils";

type FoodPickerProps = {
  foods?: FoodRecord[];
  onSelect: (food: FoodRecord) => void;
  placeholder?: string;
  excludeIds?: string[];
  /** Comma-separated allergy / restriction / dislike text to hide from results. */
  avoidText?: string | null;
  /** Soft preference: MFCT foods first; when true, hide non-MFCT unless none match. */
  preferMafoods?: boolean;
  /** Called when search has no matches — e.g. request MFCT addition. */
  onNoMatch?: (query: string) => void;
  noMatchLabel?: string;
};

function foodSearchScore(food: FoodRecord) {
  let score = 0;
  if (food.provenance === "mafoods_2019") score += 100;
  if (food.food_code) score += 10;
  if (food.verified) score += 5;
  score += foodCompleteness(food).recorded;
  return score;
}

/** Search across the food database and pick one food. */
export default function FoodPicker({
  foods = [],
  onSelect,
  placeholder = "Search foods by name, local name or code",
  excludeIds = [],
  avoidText,
  preferMafoods = true,
  onNoMatch,
  noMatchLabel = "Request MFCT addition",
}: FoodPickerProps) {
  const [term, setTerm] = useState("");
  const excluded = useMemo(() => new Set(excludeIds), [excludeIds]);

  const results = useMemo(() => {
    const query = term.trim().toLowerCase();
    if (!query) return [];
    const matched = foods
      .filter((food) => !excluded.has(food.id))
      .filter((food) => !foodMatchesAvoidText(food, avoidText))
      .filter((food) =>
        [
          food.name,
          food.english_name,
          food.local_names,
          food.food_code,
          food.regional_names,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query)),
      )
      .sort((a, b) => foodSearchScore(b) - foodSearchScore(a));

    if (!preferMafoods) return matched.slice(0, 8);
    const mafoods = matched.filter((food) => food.provenance === "mafoods_2019");
    return (mafoods.length ? mafoods : matched).slice(0, 8);
  }, [term, foods, excluded, avoidText, preferMafoods]);

  const query = term.trim();

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="h-10 rounded-xl pl-9"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={placeholder}
        />
      </div>
      {results.length ? (
        <ul className="mt-2 divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
          {results.map((food) => {
            const { recorded, total } = foodCompleteness(food);
            const isMafoods = food.provenance === "mafoods_2019";
            return (
              <li key={food.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(food);
                    setTerm("");
                  }}
                  className="flex w-full items-center justify-between gap-3 bg-card px-3 py-2 text-left transition hover:bg-accent"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium">
                      {food.name}
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {[
                        food.food_code,
                        food.local_names,
                        labelOf(
                          [...FOOD_GROUPS],
                          food.food_group,
                          "Miscellaneous",
                        ),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {isMafoods ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        MAFOODS
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        non-MFCT
                      </span>
                    )}
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        recorded === 0
                          ? "bg-amber-50 text-amber-800"
                          : recorded < total
                            ? "bg-sky-50 text-sky-800"
                            : "bg-emerald-50 text-emerald-800",
                      )}
                    >
                      {recorded === 0 ? "no values" : `${recorded}/${total}`}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {query && !results.length ? (
        <div className="mt-2 space-y-2 rounded-xl border border-dashed border-border px-3 py-2">
          <p className="text-[11.5px] text-muted-foreground">
            No MFCT/library match for “{query}”. Do not invent a foreign food
            entry — request an authorised database addition or use a clearly
            labelled alternative.
          </p>
          {onNoMatch ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-[11px]"
              onClick={() => {
                onNoMatch(query);
                setTerm("");
              }}
            >
              {noMatchLabel}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
