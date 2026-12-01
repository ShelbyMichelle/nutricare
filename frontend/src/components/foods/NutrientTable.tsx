import {
  NUTRIENTS,
  NUTRIENT_GROUPS,
  fmtNutrient,
  isMissing,
  nutrientValue,
  type FoodRecord,
  type NutrientKey,
  type NutrientValues,
} from "@/lib/nutrients";
import { cn } from "@/lib/utils";

type NutrientTableProps = {
  values?: NutrientValues | FoodRecord | null;
  missing?: Array<{ key: string }>;
  keys?: NutrientKey[];
  className?: string;
  compact?: boolean;
};

/**
 * Nutrient table. A null value prints as not recorded, so a missing value can
 * never be read as a zero.
 */
export default function NutrientTable({
  values,
  missing = [],
  keys,
  className,
  compact = false,
}: NutrientTableProps) {
  const missingKeys = new Set(missing.map((item) => item.key));
  const visible = NUTRIENTS.filter((nutrient) => !keys || keys.includes(nutrient.key));
  const groups = NUTRIENT_GROUPS.map((group) => ({
    group,
    rows: visible.filter((nutrient) => nutrient.group === group),
  })).filter((item) => item.rows.length);

  return (
    <div className={cn("space-y-3", className)}>
      {groups.map(({ group, rows }) => {
        const groupMissing = rows.filter((nutrient) =>
          missingKeys.has(nutrient.key),
        );
        return (
          <div key={group}>
            <p className="label-xs mb-1">{group}</p>
            <div className="overflow-hidden rounded-xl border border-border/70">
              <table className="w-full text-left text-[12px]">
                <tbody>
                  {rows.map((nutrient) => {
                    const sourceFood =
                      values && "id" in values ? (values as FoodRecord) : null;
                    const value =
                      sourceFood
                        ? nutrientValue(sourceFood, nutrient.key)
                        : (values as NutrientValues | null | undefined)?.[
                            nutrient.key
                          ];
                    const absent = isMissing(value);
                    const qualifier = sourceFood?.nutrient_qualifiers?.[nutrient.key];
                    const origin = sourceFood?.nutrient_origins?.[nutrient.key];
                    return (
                      <tr
                        key={nutrient.key}
                        className="border-b border-border/60 last:border-0"
                      >
                        <td className={cn("px-3", compact ? "py-1.5" : "py-2")}>
                          {nutrient.label}
                          {qualifier ? (
                            <span
                              className="ml-1.5 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold text-amber-900"
                              title={`Source marker ${qualifier.raw_value}: ${qualifier.marker.replace("_", " ")}`}
                            >
                              {qualifier.marker === "uncertain"
                                ? "uncertain"
                                : qualifier.marker === "assumed"
                                  ? "assumed"
                                  : "quality note"}
                            </span>
                          ) : null}
                          {origin === "borrowed" ? (
                            <span
                              className="ml-1 rounded bg-sky-100 px-1 py-0.5 text-[9px] font-medium text-sky-900"
                              title="This nutrient value was borrowed from a matched external source."
                            >
                              borrowed
                            </span>
                          ) : origin === "malawi_analytical" ? (
                            <span
                              className="ml-1 rounded bg-emerald-100 px-1 py-0.5 text-[9px] font-medium text-emerald-900"
                              title="This nutrient value is marked in the publication as original Malawian analytical data."
                            >
                              Malawi analysis
                            </span>
                          ) : null}
                        </td>
                        <td
                          className={cn(
                            "px-3 text-right font-semibold tabular-nums",
                            compact ? "py-1.5" : "py-2",
                          )}
                        >
                          {absent ? (
                            <span className="font-normal text-muted-foreground">
                              not recorded
                            </span>
                          ) : (
                            fmtNutrient(value)
                          )}
                        </td>
                        <td
                          className={cn(
                            "w-12 px-3 text-muted-foreground",
                            compact ? "py-1.5" : "py-2",
                          )}
                        >
                          {absent ? "" : nutrient.unit}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {groupMissing.length > 0 ? (
              <p className="mt-1 text-[11px] text-amber-700">
                No total for{" "}
                {groupMissing
                  .map((nutrient) => `${nutrient.label} (${nutrient.unit})`)
                  .join(", ")}
                : at least one item has no recorded value.
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
