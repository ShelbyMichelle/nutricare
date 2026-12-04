"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  GraduationCap,
  Stethoscope,
  Users,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { CLINICAL_MODULES } from "@/lib/clinical-modules";

export default function ClinicalPage() {
  const [openItem, setOpenItem] = useState<string>(CLINICAL_MODULES[0].key);

  return (
    <div className="space-y-5">
      <header>
        <p className="label-xs">Clinical modules</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
          Condition-specific guidance
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Assessment focus, safety prompts, education topics, suggested labs and
          monitoring check-ins for each condition. Linked on a patient record,
          they surface inside ADIME as tooling prompts — not protocols: no
          nutrient targets, medicine advice or treatment plans are generated.
        </p>
      </header>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-[12px] leading-relaxed text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong className="font-semibold">Clinical review required.</strong>{" "}
          Every recommendation for an individual patient must be confirmed
          against the treating team&apos;s guideline, the patient&apos;s full
          clinical picture and local protocol. NutriCare never prescribes
          fluids, feeds, supplements or medicines.
        </p>
      </div>

      <Accordion
        type="single"
        collapsible
        value={openItem}
        onValueChange={(v) => setOpenItem(v || openItem)}
        className="space-y-2.5"
      >
        {CLINICAL_MODULES.map((m) => (
          <AccordionItem
            key={m.key}
            value={m.key}
            className="surface overflow-hidden border-b-0 px-4"
          >
            <AccordionTrigger className="py-4 hover:no-underline">
              <div className="flex items-start gap-3 text-left">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                  <Stethoscope className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[14.5px] font-semibold text-foreground">
                    {m.name}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {m.tagline}
                  </p>
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pb-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="label-xs">Assessment focus</p>
                  <ul className="mt-1.5 space-y-1">
                    {m.focus.map((f) => (
                      <li
                        key={f}
                        className="flex gap-1.5 text-[12.5px] leading-relaxed text-foreground"
                      >
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary/60" />{" "}
                        {f}
                      </li>
                    ))}
                  </ul>
                  <p className="label-xs mt-4">Education topics</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.education.map((e) => (
                      <span
                        key={e}
                        className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {e}
                      </span>
                    ))}
                  </div>
                  <p className="label-xs mt-4">Suggested labs (ADIME)</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.suggestedLabs.map((lab) => (
                      <span
                        key={lab.name}
                        className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-[11px] text-emerald-950"
                      >
                        {lab.name}
                        {lab.unit ? ` · ${lab.unit}` : ""}
                      </span>
                    ))}
                  </div>
                  <p className="label-xs mt-4">Monitoring prompts</p>
                  <ul className="mt-1.5 space-y-1">
                    {m.monitoringPrompts.map((prompt) => (
                      <li
                        key={prompt}
                        className="flex gap-1.5 text-[12.5px] leading-relaxed text-foreground"
                      >
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary/60" />{" "}
                        {prompt}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-900">
                      <AlertTriangle className="h-3.5 w-3.5" /> Red flags and
                      boundaries
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {m.redFlags.map((r) => (
                        <li
                          key={r}
                          className="text-[12px] leading-relaxed text-amber-900"
                        >
                          • {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="label-xs mt-3">Guideline sources</p>
                  <ul className="mt-1.5 space-y-1">
                    {m.references.map((ref) => (
                      <li key={ref.url}>
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-primary underline-offset-2 hover:underline"
                        >
                          {ref.label} <ExternalLink className="h-3 w-3" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border/60 pt-3">
                <Link
                  href="/patients"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-[11.5px] font-semibold text-primary-foreground"
                >
                  <Users className="h-3.5 w-3.5" /> Use in a patient record
                </Link>
                <Link
                  href="/education"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-[11.5px] font-semibold text-primary"
                >
                  Patient education <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={
                    m.key === "sports"
                      ? "/meal-plans?purpose=sports"
                      : "/meal-plans"
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-[11.5px] font-semibold text-primary"
                >
                  Meal plans <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={
                    m.key === "sports"
                      ? "/formulas?category=Protein%20%26%20macronutrients"
                      : "/formulas"
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-[11.5px] font-semibold text-primary"
                >
                  <GraduationCap className="h-3.5 w-3.5" /> Related formulas
                </Link>
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
