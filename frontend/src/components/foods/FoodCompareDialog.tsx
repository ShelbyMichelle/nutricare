"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  NUTRIENTS,
  fmtNutrient,
  isMissing,
  nutrientValue,
  type FoodRecord,
} from "@/lib/nutrients";

type FoodCompareDialogProps = {
  foods?: FoodRecord[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export default function FoodCompareDialog({
  foods = [],
  open,
  onOpenChange,
}: FoodCompareDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto scrollbar-slim">
        <DialogHeader>
          <DialogTitle>Compare foods</DialogTitle>
          <DialogDescription>
            Values per 100 g edible portion. A dash means the value is not
            recorded for that food; it is not a zero.
          </DialogDescription>
        </DialogHeader>
        <div className="overflow-x-auto scrollbar-slim">
          <table className="w-full min-w-[420px] text-left text-[12px]">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-semibold">Nutrient</th>
                {foods.map((food) => (
                  <th
                    key={food.id}
                    className="px-2 py-2 text-right font-semibold leading-tight"
                  >
                    {food.name}
                    <span className="block text-[10px] font-normal text-muted-foreground">
                      {food.food_code ?? food.local_names ?? ""}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {NUTRIENTS.map((nutrient) => (
                <tr
                  key={nutrient.key}
                  className="border-b border-border/60 last:border-0"
                >
                  <td className="py-1.5 pr-3">
                    {nutrient.label}{" "}
                    <span className="text-muted-foreground">
                      ({nutrient.unit})
                    </span>
                  </td>
                  {foods.map((food) => {
                    const value = nutrientValue(food, nutrient.key);
                    return (
                      <td
                        key={food.id}
                        className="px-2 py-1.5 text-right tabular-nums"
                      >
                        {isMissing(value) ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          fmtNutrient(value)
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
