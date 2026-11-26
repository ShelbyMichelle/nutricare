"use client";

import { useState } from "react";
import { ArrowRight, ChevronDown, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Assessment } from "@/lib/adime-types";
import { fmtDate, fmtNumber } from "@/lib/format";

type AssessmentHistoryProps = {
  records: Assessment[];
  editingId: string | null;
  onEdit: (record: Assessment) => void;
  onCancel: () => void;
};

export default function AssessmentHistory({
  records,
  editingId,
  onEdit,
  onCancel,
}: AssessmentHistoryProps) {
  const [open, setOpen] = useState(true);

  return (
    <section className="surface p-5">
      <button
        type="button"
        onClick={() => setOpen((s) => !s)}
        className="flex w-full items-center justify-between"
      >
        <h2 className="text-[16px] font-semibold">
          Assessment history ({records.length})
        </h2>
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <ul className="mt-3 divide-y divide-border/70">
          {records.map((a, index) => {
            const previous = records[index + 1];
            const change =
              a.weight_kg != null && previous?.weight_kg != null
                ? Number(a.weight_kg) - Number(previous.weight_kg)
                : null;
            return (
              <li
                key={a.id}
                className={`py-3 ${editingId === a.id ? "rounded-xl bg-accent/40 px-3" : ""}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="text-[13px] font-semibold">
                      {fmtDate(a.assessment_date)}
                    </p>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      visit {records.length - index}
                    </span>
                    {editingId === a.id ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                        editing
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {editingId === a.id ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-[11.5px]"
                        onClick={onCancel}
                      >
                        Stop editing
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5 rounded-lg bg-white text-[11.5px]"
                        onClick={() => onEdit(a)}
                      >
                        <PencilLine className="h-3.5 w-3.5" /> Edit
                      </Button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-[11.5px] text-muted-foreground">
                  {a.weight_kg
                    ? `${fmtNumber(a.weight_kg)} kg`
                    : "no weight"}{" "}
                  · {a.bmi ? `BMI ${fmtNumber(a.bmi)}` : "no BMI"}
                  {a.muac_cm ? ` · MUAC ${fmtNumber(a.muac_cm)} cm` : ""}
                  {a.percent_weight_change != null
                    ? ` · ${fmtNumber(a.percent_weight_change)}% change`
                    : ""}
                  {change != null ? (
                    <span
                      className={`ml-1 font-medium ${
                        change < 0
                          ? "text-amber-700"
                          : change > 0
                            ? "text-emerald-700"
                            : ""
                      }`}
                    >
                      (
                      <ArrowRight className="inline h-3 w-3" />{" "}
                      {change > 0 ? "+" : ""}
                      {fmtNumber(change)} kg vs previous visit)
                    </span>
                  ) : null}
                </p>
                {a.dietary_recall ? (
                  <p className="mt-1 line-clamp-2 text-[12px] text-muted-foreground">
                    Recall: {a.dietary_recall}
                  </p>
                ) : null}
                {a.clinical_findings ? (
                  <p className="mt-1 line-clamp-2 text-[12px] text-muted-foreground">
                    Clinical: {a.clinical_findings}
                  </p>
                ) : null}
                {a.labs && a.labs.length > 0 ? (
                  <p className="mt-1 text-[11.5px] text-muted-foreground">
                    Labs:{" "}
                    {a.labs
                      .map(
                        (l) =>
                          `${l.name} ${l.value ?? ""}${l.unit ? ` ${l.unit}` : ""}`,
                      )
                      .join(" · ")}
                  </p>
                ) : null}
              </li>
            );
          })}
          {records.length === 0 ? (
            <li className="py-3 text-[12.5px] text-muted-foreground">
              No assessments saved yet.
            </li>
          ) : null}
        </ul>
      ) : null}
    </section>
  );
}
