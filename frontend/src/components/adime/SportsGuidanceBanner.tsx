"use client";

import { AlertTriangle, Dumbbell } from "lucide-react";
import { getModule } from "@/lib/clinical-modules";

type SportsGuidanceBannerProps = {
  conditions?: string[] | null;
  compact?: boolean;
};

export default function SportsGuidanceBanner({
  conditions,
  compact = false,
}: SportsGuidanceBannerProps) {
  if (!(conditions ?? []).includes("sports")) return null;
  const sportsModule = getModule("sports");
  if (!sportsModule) return null;

  if (compact) {
    return (
      <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 p-3 text-[12px] leading-relaxed text-sky-950">
        <Dumbbell className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
        <div>
          <p className="font-semibold">Sports nutrition prompts</p>
          <p className="mt-0.5 text-sky-900/80">
            Review training timing, recovery meals and fluid needs. Suggested
            education: {sportsModule.education.slice(0, 3).join(" · ")}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sky-950">
      <div className="flex items-start gap-2.5">
        <Dumbbell className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
        <div className="min-w-0">
          <p className="text-[13px] font-semibold">
            Sports nutrition assessment focus
          </p>
          <p className="mt-0.5 text-[11.5px] text-sky-900/80">
            Prompts from the clinical module — confirm against the athlete&apos;s
            training plan and clinical picture.
          </p>
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-[12px] leading-relaxed text-sky-950">
        {sportsModule.focus.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-600" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      {sportsModule.redFlags.length ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-[11.5px] text-amber-950">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <p className="font-semibold">Red flags</p>
            <ul className="mt-1 space-y-0.5">
              {sportsModule.redFlags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      <p className="mt-3 text-[11.5px] text-sky-900/80">
        Education topics: {sportsModule.education.join(" · ")}
      </p>
    </div>
  );
}
