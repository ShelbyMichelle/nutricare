import type { ReactNode } from "react";

type FieldProps = {
  label: string;
  unit?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
};

export default function Field({
  label,
  unit,
  hint,
  error,
  children,
  className = "",
}: FieldProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-medium text-foreground">{label}</span>
        {unit ? (
          <span className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
            {unit}
          </span>
        ) : null}
      </div>
      <div
        className={
          error
            ? "[&_input]:border-rose-400 [&_select]:border-rose-400 [&_textarea]:border-rose-400"
            : ""
        }
      >
        {children}
      </div>
      {error ? (
        <p className="text-[11px] font-medium leading-snug text-rose-700">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
