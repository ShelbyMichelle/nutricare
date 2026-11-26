import type { ComponentType, SVGProps } from "react";
import { cn } from "@/lib/utils";

type StatIcon = ComponentType<
  SVGProps<SVGSVGElement> & {
    strokeWidth?: number | string;
  }
>;

type StatCardProps = {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  icon?: StatIcon;
  tone?: "mint" | "forest" | "white";
};

const tones: Record<NonNullable<StatCardProps["tone"]>, string> = {
  mint: "bg-accent text-primary",
  forest: "bg-primary text-primary-foreground",
  white: "bg-muted text-primary",
};

export default function StatCard({
  label,
  value,
  unit,
  hint,
  icon: Icon,
  tone = "mint",
}: StatCardProps) {
  return (
    <div className="surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="label-xs leading-4">{label}</p>
        {Icon ? (
          <span
            className={cn(
              "grid h-8 w-8 shrink-0 place-items-center rounded-xl",
              tones[tone],
            )}
          >
            <Icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p className="mt-3 flex items-baseline gap-1 font-display text-[26px] font-semibold leading-none text-foreground">
        {value}
        {unit ? (
          <span className="text-xs font-medium text-muted-foreground">{unit}</span>
        ) : null}
      </p>
      {hint ? (
        <p className="mt-1.5 text-[11.5px] leading-snug text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
