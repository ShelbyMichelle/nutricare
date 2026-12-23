import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader } from "@/oc/components/layout/page-header";
import type { BillingConfig, Method } from "@/oc/lib/billing/plans";
import { HelpContact } from "@/oc/components/help-contact";
import { CopyButton } from "./copy-button";
import { AirtelMark, BankMark, TnmMark } from "./pay-marks";

type Key = Exclude<Method, "PAYCHANGU">;

const WAYS: { key: Key; title: string; how: string; mark: ReactNode; ring: string; spaced: (n: string) => string }[] = [
  { key: "AIRTEL_MONEY", title: "Airtel Money", how: "Send from the Airtel Money menu, or *211#.", mark: <AirtelMark />, ring: "ring-[#e40000]/15", spaced: phone },
  { key: "TNM_MPAMBA", title: "TNM Mpamba", how: "Send from the Mpamba menu, or *444#.", mark: <TnmMark />, ring: "ring-[#00843d]/15", spaced: phone },
  { key: "BANK_TRANSFER", title: "National Bank of Malawi", how: "Pay in at any branch, or transfer from your banking app.", mark: <BankMark />, ring: "ring-[#0b3d91]/15", spaced: (n) => n },
];

/**
 * Yearly running cost, estimated 21 Dec 2026: web hosting (about USD 20 a month),
 * managed Postgres with backups (about USD 10-20), transactional email (about
 * USD 20) and the domain, so about USD 60 a month or USD 720 a year, at
 * MWK 1,734 per USD. Update when the real hosting bills are known.
 */
const YEAR_COST = 1_250_000;
const GOAL_YEAR = 2027;
const NEXT_GOALS = [
  { title: "Chichewa and Tumbuka for every family", text: "Translate all patient education into Chichewa and Tumbuka, checked by nutrition professionals who speak them." },
  { title: "Expert review every year", text: "Registered nutritionists and dietitians review every calculation and handout against the latest Malawi guidelines." },
  { title: "Training in all 28 districts", text: "Short training sessions so nurses and health workers in every district can use OfficialCare with confidence." },
];
const fmt = (n: number) => n.toLocaleString("en-GB");

function phone(n: string) {
  const m = n.replace(/\s/g, "").match(/^\+(265)(\d{3})(\d{3})(\d{3})$/);
  return m ? `+${m[1]} ${m[2]} ${m[3]} ${m[4]}` : n;
}

export function SupportView({ accounts }: { accounts: BillingConfig["accounts"] }) {
  const ways = WAYS.filter((w) => accounts[w.key]?.number);
  return (
    <>
      <PageHeader eyebrow="Account" title="Support OfficialCare" description="OfficialCare is free for everyone" image="breastfeeding" />
      <div className="space-y-6">
        <section className="rounded-xl bg-brand-950 p-6 text-white shadow-e2 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-200">Free for everyone</p>
          <h2 className="mt-2 max-w-xl font-serif text-2xl font-semibold leading-tight sm:text-3xl">Every tool is free. Always.</h2>
          <p className="mt-3 max-w-2xl text-[15px] text-white/80">
            Every nurse, dietitian and student gets every tool, with no trial, no plans and no payment needed. If OfficialCare helps your work and you would like to
            help keep it running, you are welcome to give. It is entirely your choice, and a gift unlocks nothing: supporters get exactly what everyone else gets.
          </p>
        </section>

        <section aria-labelledby="goals" className="space-y-3">
          <h2 id="goals" className="font-serif text-xl font-semibold">What your support makes possible</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <article className="rounded-xl border-2 border-brand-700 bg-white p-5 shadow-e1 md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">Goal 1 · Now</p>
              <h3 className="mt-1 font-serif text-xl font-semibold">Keep OfficialCare online and free through {GOAL_YEAR}</h3>
              <p className="mt-1 font-serif text-3xl font-semibold text-brand-900">MWK {fmt(YEAR_COST)} <span className="text-base font-normal text-ink-2">for the year</span></p>
              <p className="mt-2 text-sm text-ink-2">This covers the secure server, the database and its daily backups, account emails and the web address. That is about MWK {fmt(Math.round(YEAR_COST / 12 / 1000) * 1000)} a month.</p>
              <ul className="mt-4 grid gap-2 sm:grid-cols-3">
                {[[Math.round(YEAR_COST / 365 / 500) * 500, "keeps the app online for a day"], [Math.round(YEAR_COST / 52 / 1000) * 1000, "keeps it online for a week"], [Math.round(YEAR_COST / 12 / 1000) * 1000, "keeps it online for a month"]].map(([a, t]) => (
                  <li key={t as string} className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-950"><b>MWK {fmt(a as number)}</b> {t}</li>
                ))}
              </ul>
            </article>
            {NEXT_GOALS.map((g, i) => (
              <article key={g.title} className="rounded-xl border border-line bg-white p-5 shadow-e1">
                <p className="text-xs font-semibold uppercase tracking-widest text-ink-2">Goal {i + 2} · Next</p>
                <h3 className="mt-1 font-serif text-lg font-semibold">{g.title}</h3>
                <p className="mt-1 text-sm text-ink-2">{g.text}</p>
              </article>
            ))}
          </div>
          <p className="text-sm text-ink-2">See how OfficialCare is being used on our live <Link href="/impact" className="font-semibold text-brand-800 underline">impact page</Link>.</p>
        </section>

        <section aria-labelledby="ways" className="space-y-3">
          <h2 id="ways" className="font-serif text-xl font-semibold">Ways to give</h2>
          <div className="grid gap-4 lg:grid-cols-3">
            {ways.length ? ways.map((w) => {
              const a = accounts[w.key]!;
              return (
                <article key={w.key} className={`flex flex-col rounded-xl border border-line bg-white p-5 shadow-e1 ring-4 ${w.ring}`}>
                  <div className="flex items-center gap-3">
                    {w.mark}
                    <h3 className="font-serif text-lg font-semibold leading-tight">{w.title}</h3>
                  </div>
                  <p className="mt-4 text-xs font-medium uppercase tracking-wide text-ink-2">{w.key === "BANK_TRANSFER" ? "Account number" : "Number"}</p>
                  <p className="mt-1 font-mono text-xl font-semibold tracking-wide text-ink">{w.spaced(a.number)}</p>
                  <p className="mt-1 text-sm text-ink-2">Account name: <b className="text-ink">{a.name}</b></p>
                  <p className="mt-3 text-sm text-ink-2">{w.how}</p>
                  <div className="mt-auto pt-4"><CopyButton value={a.number.replace(/\s/g, "")} label={`${w.title} number`} /></div>
                </article>
              );
            }) : <p className="rounded-lg border border-line bg-white p-5 text-sm">Support details will be added soon.</p>}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-white p-5 text-sm shadow-e1">
          <h2 className="font-serif text-lg font-semibold">Good to know</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-2">
            <li>Give any amount you like, once or whenever you wish. There is no minimum.</li>
            <li>OfficialCare does not ask for your card or wallet details, and keeps no record of who gave.</li>
            <li>Gifts help pay for hosting and keep the app free for health workers in Malawi.</li>
          </ul>
          <p className="mt-4 text-ink-2"><HelpContact /></p>
          <p className="mt-4 font-medium text-brand-900">Thank you for using OfficialCare, and for caring for the people you serve.</p>
        </section>
      </div>
    </>
  );
}
