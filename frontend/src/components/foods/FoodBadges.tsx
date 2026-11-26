import { CheckCircle2, CircleDashed } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DATA_QUALITY, FOOD_GROUPS, PROVENANCE, labelOf } from "@/lib/nutrients";
import { cn } from "@/lib/utils";

const TONES = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-800",
  blue: "border-sky-200 bg-sky-50 text-sky-800",
  yellow: "border-amber-200 bg-amber-50 text-amber-800",
  purple: "border-violet-200 bg-violet-50 text-violet-800",
  gray: "border-border bg-muted text-muted-foreground",
} as const;

type Tone = keyof typeof TONES;

export function QualityBadge({
  value,
  verified,
  className,
}: {
  value?: string | null;
  verified?: boolean | null;
  className?: string;
}) {
  const quality =
    DATA_QUALITY.find((item) => item.value === value) ?? DATA_QUALITY[4];
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1 text-[10.5px] font-medium",
        TONES[quality.tone as Tone],
        className,
      )}
    >
      {verified ? (
        <CheckCircle2 className="h-3 w-3" />
      ) : (
        <CircleDashed className="h-3 w-3" />
      )}
      {quality.label}
      {verified ? " · verified" : ""}
    </Badge>
  );
}

export function ProvenanceBadge({
  value,
  className,
}: {
  value?: string | null;
  className?: string;
}) {
  const item = PROVENANCE.find((entry) => entry.value === value);
  if (!item) return null;
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[10.5px] font-medium",
        value === "local_extension" ? TONES.purple : TONES.gray,
        className,
      )}
    >
      {item.label}
    </Badge>
  );
}

export function GroupBadge({
  value,
  className,
}: {
  value?: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-semibold text-secondary-foreground",
        className,
      )}
    >
      {labelOf([...FOOD_GROUPS], value, "Miscellaneous")}
    </span>
  );
}
