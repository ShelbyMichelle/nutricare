"use client";

import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import {
  Info,
  Leaf,
  Mail,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { settingsQuery } from "@/hooks/useWorkspace";
import { CLINICAL_MODULES } from "@/lib/clinical-modules";
import { FORMULAS } from "@/lib/formulas";

const SECTIONS = [
  {
    title: "What NutriCare is",
    body: "A nutrition care workspace for dietitians, nutritionists, students, patients and clinics. It follows the ADIME workflow — assessment, nutrition diagnosis, intervention, monitoring and evaluation — and keeps the calculations, food data and education that support your clinical reasoning.",
  },
  {
    title: "Clinical modules",
    body: "Eleven condition modules (diabetes, hypertension, renal, cardiovascular, HIV, liver, cancer, burns, paediatrics, maternal and sports) provide assessment focus, red flags, education topics, suggested labs and monitoring prompts. When linked on a patient record, these tools appear inside ADIME. They remain prompts for clinical reasoning — not treatment protocols.",
  },
  {
    title: "Who it is for",
    body: "Dietitians and nutritionists in clinics and hospitals, nutrition and dietetics students, patients following a care plan, and clinic administrators overseeing a nutrition service. Each role gets a different workspace and different permissions.",
  },
  {
    title: "What it does not do",
    body: "NutriCare is clinical decision support. It does not diagnose, prescribe medicines, order intravenous fluids, enteral or parenteral nutrition, or replace the treating team's guideline. Every target shown is entered or calculated by a professional, and must be confirmed against the patient's full clinical picture.",
  },
  {
    title: "Formula sources",
    body: "Formulas marked available carry their published reference, applicability, limitations and built-in test cases. Where reference tables are required (for example WHO growth Z-scores), only bundled official LMS tables are used — nothing is estimated from memory.",
  },
  {
    title: "Privacy",
    body: "Patient records are visible only to the clinician who created them and to platform administrators. Students see simulated cases only. You can export your own data or request deletion from Settings. NutriCare has not been independently certified against any health privacy law.",
  },
  {
    title: "Offline use",
    body: "Recently opened patients and ADIME records are cached on this device. Offline, you can capture assessments, monitoring, diagnoses, interventions and evaluations; they sync with de-duplication when you reconnect. Auth, payments and admin actions still need a network connection.",
  },
];

export default function AboutPage() {
  const settings = useQuery(settingsQuery);
  const whatsapp = settings.data?.support_whatsapp ?? "0883241810";
  const email = settings.data?.support_email ?? "apatsakabondo87@gmail.com";
  const available = FORMULAS.filter((f) => f.status === "available").length;

  return (
    <div className="space-y-5">
      <header className="surface overflow-hidden">
        <div className="bg-primary px-6 py-7 text-primary-foreground">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/15">
              <Leaf className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-[24px] font-semibold leading-tight">
                NutriCare
              </h1>
              <p className="text-[12px] text-primary-foreground/75">
                Nutrition care platform for Malawi
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-primary-foreground/85">
            Built for the reality of nutrition care in Malawi: local foods,
            limited connectivity, careful calculations and patient records that
            stay private.
          </p>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-3">
          <Stat label="Formulas available" value={available} />
          <Stat label="Clinical modules" value={CLINICAL_MODULES.length} />
          <Stat label="Roles supported" value={5} />
        </div>
      </header>

      <section className="surface overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
          <Image
            src="/apatsa.jpeg"
            alt="Apatsa Kabondo, founder of NutriCare"
            width={1776}
            height={2220}
            sizes="(min-width: 640px) 176px, 100vw"
            className="h-56 w-full rounded-xl object-cover object-top sm:w-44 sm:shrink-0"
          />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              Founder, NutriCare
            </p>
            <h2 className="mt-1 font-display text-[20px] font-semibold">
              Apatsa Kabondo
            </h2>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              Undergraduate, BSc (Hons) Nutrition and Dietetics
            </p>
            <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">
              I conceived NutriCare and oversee its product direction and
              development.
            </p>
          </div>
        </div>
      </section>

      {SECTIONS.map((s) => (
        <section key={s.title} className="surface p-5">
          <h2 className="text-[15px] font-semibold">{s.title}</h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
            {s.body}
          </p>
        </section>
      ))}

      <section className="surface p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <MessageCircle className="h-4 w-4 text-primary" /> Support
        </h2>
        <div className="mt-2 space-y-1.5 text-[12.5px]">
          <a
            href={`https://wa.me/265${whatsapp.replace(/^0/, "")}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 font-medium text-primary hover:underline"
          >
            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp {whatsapp}
          </a>
          <a
            href={`mailto:${email}`}
            className="flex items-center gap-1.5 font-medium text-primary hover:underline"
          >
            <Mail className="h-3.5 w-3.5" /> {email}
          </a>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/formulas"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-[11.5px] font-semibold text-primary"
          >
            <Sparkles className="h-3.5 w-3.5" /> Formula library
          </Link>
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-[11.5px] font-semibold text-primary"
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Settings & privacy
          </Link>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <Info className="h-4 w-4 text-primary" /> Not yet connected
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-muted-foreground">
          <li>
            Automatic online payments and subscriptions are not connected.
            Payments are manual and verified by an administrator.
          </li>
          <li>
            Offline synchronisation is designed for but not implemented.
          </li>
          <li>
            SMS appointment reminders are not connected. Email confirmations and
            day-before reminders are sent when a patient has a portal email.
          </li>
        </ul>
      </section>

      <footer className="pb-6 text-center">
        <p className="font-display text-[15px] font-semibold text-primary">
          Developed by Apatsa Kabondo
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          NutriCare · version 1.0 · Malawi
        </p>
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-accent/50 px-3.5 py-2.5">
      <p className="text-[10.5px] uppercase tracking-wide text-primary/70">
        {label}
      </p>
      <p className="font-display text-[20px] font-semibold text-primary">
        {value}
      </p>
    </div>
  );
}
