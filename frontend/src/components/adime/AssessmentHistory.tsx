"use client";

import { useState } from "react";
import { ArrowRight, ChevronDown, Eye, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Assessment } from "@/lib/adime-types";
import { fmtDate, fmtNumber } from "@/lib/format";

type AssessmentHistoryProps = {
  records: Assessment[];
  editingId: string | null;
  viewingId?: string | null;
  onEdit: (record: Assessment) => void;
  onView?: (record: Assessment) => void;
  onCancel: () => void;
};

export default function AssessmentHistory({
  records,
  editingId,
  viewingId = null,
  onEdit,
  onView,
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
            const active = editingId === a.id || viewingId === a.id;
            return (
              <li
                key={a.id}
                className={`py-3 ${active ? "rounded-xl bg-accent/40 px-3" : ""}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold">
                      {fmtDate(a.assessment_date)}
                    </p>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      visit {records.length - index}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        a.status === "draft"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {a.status === "draft" ? "draft" : "completed"}
                    </span>
                    {editingId === a.id ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                        editing
                      </span>
                    ) : null}
                    {viewingId === a.id ? (
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-900">
                        viewing
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {active ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-[11.5px]"
                        onClick={onCancel}
                      >
                        Close
                      </Button>
                    ) : (
                      <>
                        {onView ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1.5 rounded-lg bg-white text-[11.5px]"
                            onClick={() => onView(a)}
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="gap-1.5 rounded-lg bg-white text-[11.5px]"
                          onClick={() => onEdit(a)}
                        >
                          <PencilLine className="h-3.5 w-3.5" /> Edit
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-[11.5px] text-muted-foreground">
                  {a.reason_for_visit ? `${a.reason_for_visit} · ` : ""}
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
              </li>
            );
          })}
          {!records.length ? (
            <li className="py-6 text-center text-[12.5px] text-muted-foreground">
              No assessments yet. Save the first visit above — later follow-ups
              are added as new dated visits and do not erase earlier ones.
            </li>
          ) : null}
        </ul>
      ) : null}
    </section>
  );
}
