"use client";

import { AlertTriangle, Stethoscope } from "lucide-react";
import {
  getModulesForConditions,
  type ClinicalModule,
} from "@/lib/clinical-modules";

type ModuleGuidanceBannerProps = {
  conditions?: string[] | null;
  compact?: boolean;
  /** Limit to specific module keys; defaults to all matching patient conditions. */
  moduleKeys?: string[];
};

function ModuleBlock({
  module,
  compact,
}: {
  module: ClinicalModule;
  compact: boolean;
}) {
  if (compact) {
    return (
      <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-[12px] leading-relaxed text-emerald-950">
        <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <div>
          <p className="font-semibold">{module.name} prompts</p>
          <p className="mt-0.5 text-emerald-900/80">
            Review assessment focus and red flags. Suggested education:{" "}
            {module.education.slice(0, 3).join(" · ")}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-950">
      <div className="flex items-start gap-2.5">
        <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <div className="min-w-0">
          <p className="text-[13px] font-semibold">
            {module.name} — assessment focus
          </p>
          <p className="mt-0.5 text-[11.5px] text-emerald-900/80">
            Prompts from the clinical module — confirm against the treating
            team&apos;s guideline and the patient&apos;s full picture.
          </p>
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-[12px] leading-relaxed">
        {module.focus.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-600" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      {module.redFlags.length ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-[11.5px] text-amber-950">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <p className="font-semibold">Red flags</p>
            <ul className="mt-1 space-y-0.5">
              {module.redFlags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      <p className="mt-3 text-[11.5px] text-emerald-900/80">
        Education topics: {module.education.join(" · ")}
      </p>
      {module.suggestedLabs.length ? (
        <p className="mt-1.5 text-[11.5px] text-emerald-900/80">
          Suggested labs:{" "}
          {module.suggestedLabs.map((l) => l.name).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

export default function ModuleGuidanceBanner({
  conditions,
  compact = false,
  moduleKeys,
}: ModuleGuidanceBannerProps) {
  let modules = getModulesForConditions(conditions);
  if (moduleKeys?.length) {
    const allow = new Set(moduleKeys);
    modules = modules.filter((m) => allow.has(m.key));
  }
  if (!modules.length) return null;

  return (
    <div className={modules.length > 1 ? "space-y-2.5" : undefined}>
      {modules.map((module) => (
        <ModuleBlock key={module.key} module={module} compact={compact} />
      ))}
    </div>
  );
}
