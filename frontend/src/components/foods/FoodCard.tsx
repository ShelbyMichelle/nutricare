"use client";

import { GroupBadge, QualityBadge } from "@/components/foods/FoodBadges";
import { Checkbox } from "@/components/ui/checkbox";
import { Image } from "@/components/ui/image";
import {
  foodCompleteness,
  fmtNutrient,
  isMissing,
  nutrientValue,
  type FoodRecord,
} from "@/lib/nutrients";

type FoodCardProps = {
  food: FoodRecord;
  onOpen: () => void;
  compare?: boolean;
  onToggleCompare?: (food: FoodRecord) => void;
};

export default function FoodCard({
  food,
  onOpen,
  compare,
  onToggleCompare,
}: FoodCardProps) {
  const { recorded, total } = foodCompleteness(food);
  const energy = nutrientValue(food, "energy_kcal");
  const protein = nutrientValue(food, "protein_g");

  return (
    <div className="surface relative overflow-hidden">
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <div className="h-24 w-full bg-secondary sm:h-28">
          {food.image_url ? (
            <Image
              src={food.image_url}
              alt={food.name}
              className="h-24 w-full sm:h-28"
              fittingType="fill"
            />
          ) : (
            <div className="flex h-24 items-center justify-center text-[26px] font-semibold text-primary/25 sm:h-28">
              {food.name?.slice(0, 1)}
            </div>
          )}
        </div>
        <div className="space-y-1.5 p-3">
          <h3 className="pr-7 text-[13.5px] font-semibold leading-snug">
            {food.name}
          </h3>
          {food.local_names ? (
            <p className="truncate text-[11.5px] text-muted-foreground">
              {food.local_names}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-1.5">
            <GroupBadge value={food.food_group} />
            {food.food_code ? (
              <span className="text-[10.5px] text-muted-foreground">
                #{food.food_code}
              </span>
            ) : null}
          </div>
          <div className="flex items-baseline gap-2 text-[11.5px]">
            {isMissing(energy) ? (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                {recorded === 0
                  ? "values pending"
                  : `${recorded}/${total} nutrients`}
              </span>
            ) : (
              <>
                <span className="font-semibold">
                  {fmtNutrient(energy, "kcal", 0)}
                </span>
                <span className="text-muted-foreground">
                  {fmtNutrient(protein, "g protein")}
                </span>
              </>
            )}
          </div>
          <QualityBadge value={food.data_quality} verified={food.verified} />
        </div>
      </button>
      {onToggleCompare ? (
        <div className="absolute right-2 top-2 rounded-lg bg-card/90 p-1 shadow-sm">
          <Checkbox
            checked={!!compare}
            onCheckedChange={() => onToggleCompare(food)}
            aria-label={`Select ${food.name} for comparison`}
          />
        </div>
      ) : null}
    </div>
  );
}
