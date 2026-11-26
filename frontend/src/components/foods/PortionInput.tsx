"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  availableUnits,
  resolvePortion,
  round,
  type FoodRecord,
  type PortionRecord,
} from "@/lib/nutrients";

type PortionInputProps = {
  food?: FoodRecord | null;
  portions?: PortionRecord[];
  amount: string;
  unit: string;
  onAmount: (value: string) => void;
  onUnit: (value: string) => void;
  className?: string;
};

/** Amount plus unit for one food. Grams come only from a recorded weight. */
export default function PortionInput({
  food,
  portions = [],
  amount,
  unit,
  onAmount,
  onUnit,
  className,
}: PortionInputProps) {
  const units = availableUnits(food, portions);
  const resolved = unit
    ? resolvePortion({ food, portions, amount, unit })
    : { grams: null, error: null, measure: null };

  return (
    <div className={className}>
      <div className="flex gap-2">
        <Input
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          className="h-10 w-[88px] rounded-xl"
          value={amount}
          onChange={(event) => onAmount(event.target.value)}
          placeholder="Amount"
        />
        <Select value={unit} onValueChange={onUnit}>
          <SelectTrigger className="h-10 flex-1 rounded-xl">
            <SelectValue placeholder="Unit" />
          </SelectTrigger>
          <SelectContent>
            {units.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {resolved.error ? (
        <p className="mt-1 text-[11px] leading-snug text-amber-700">
          {resolved.error}
        </p>
      ) : resolved.grams !== null && resolved.grams > 0 ? (
        <p className="mt-1 text-[11px] text-muted-foreground">
          ={" "}
          <span className="font-semibold text-foreground">
            {round(resolved.grams, 1) ?? "—"} g
          </span>{" "}
          as weighed
          {resolved.measure
            ? ` from ${resolved.measure.measure || resolved.measure.label}`
            : ""}
        </p>
      ) : null}
    </div>
  );
}
