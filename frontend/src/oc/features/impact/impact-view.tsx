import Image from "next/image";
import Link from "next/link";
import { USAGE_TOOLS, type UsageTool } from "@/oc/lib/usage/tools";

export interface ImpactData {
  total: number;
  thisMonth: number;
  byTool: Record<UsageTool, number>;
  months: { month: string; count: number }[];
  professionals: number;
  organisations: number;
  since: string | null;
}

const fmt = (n: number) => n.toLocaleString("en-GB");
const monthName = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });

/** The public impact page: live, anonymous counts only. */
export function ImpactView({ data }: { data: ImpactData | null }) {
  const max = data ? Math.max(1, ...data.months.map((m) => m.count)) : 1;
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-brand-950 px-5 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/login" aria-label="OfficialCare sign in">
            <Image src="/brand/officialcare-logo-dark-bg@2x.webp" alt="OfficialCare" width={360} height={109} className="h-10 w-auto" priority />
          </Link>
          <Link href="/login" className="rounded-md bg-white px-4 py-2 text-sm font-medium text-brand-900">Sign in</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-5 py-8">
        <section>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">Our impact</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink sm:text-4xl">Nutrition care, counted honestly</h1>
          <p className="mt-3 max-w-2xl text-[15px] text-ink-2">
            These figures are live. Each one counts a result shown to a health worker in OfficialCare. We count only which tool was used and in which month:
            never a name, a patient, a place or a measurement.
          </p>
        </section>

        {data && data.total > 0 ? (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Headline figures">
              {[["Results shown so far", data.total], ["This month", data.thisMonth], ["Health workers and students registered", data.professionals], ["Clinics using OfficialCare", data.organisations]].map(([l, v]) => (
                <div key={l as string} className="rounded-xl border border-line bg-white p-5 shadow-e1">
                  <p className="font-serif text-4xl font-semibold text-brand-900">{fmt(v as number)}</p>
                  <p className="mt-1 text-sm text-ink-2">{l}</p>
                </div>
              ))}
            </section>

            <section className="rounded-xl border border-line bg-white p-5 shadow-e1" aria-labelledby="by-tool">
              <h2 id="by-tool" className="font-serif text-xl font-semibold">What health workers used{data.since ? ` since ${monthName(data.since)}` : ""}</h2>
              <ul className="mt-3 divide-y divide-line">
                {(Object.keys(USAGE_TOOLS) as UsageTool[]).filter((t) => data.byTool[t] > 0).sort((a, b) => data.byTool[b] - data.byTool[a]).map((t) => (
                  <li key={t} className="flex items-baseline justify-between gap-4 py-2 text-sm"><span>{USAGE_TOOLS[t]}</span><b className="tabular-nums">{fmt(data.byTool[t])}</b></li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-line bg-white p-5 shadow-e1" aria-labelledby="by-month">
              <h2 id="by-month" className="font-serif text-xl font-semibold">Results shown each month</h2>
              <div className="mt-4 flex h-48 items-end gap-2" role="img" aria-label={data.months.map((m) => `${monthName(m.month)}: ${fmt(m.count)}`).join(", ")}>
                {data.months.map((m) => (
                  <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${monthName(m.month)}: ${fmt(m.count)}`}>
                    <span className="text-[11px] tabular-nums text-ink-2">{m.count ? fmt(m.count) : ""}</span>
                    <div className="w-full max-w-10 rounded-t bg-brand-700" style={{ height: `${Math.max(m.count ? 2 : 0, (m.count / max) * 100)}%` }} />
                    <span className="text-[11px] text-ink-2">{monthName(m.month)}</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : (
          <section className="rounded-xl border border-line bg-white p-6 shadow-e1">
            <h2 className="font-serif text-xl font-semibold">Counting starts when OfficialCare goes live</h2>
            <p className="mt-2 text-sm text-ink-2">The first figures will appear here as soon as health workers start using OfficialCare. We will never show invented numbers.</p>
          </section>
        )}

        <section className="rounded-xl bg-brand-950 p-6 text-white shadow-e2">
          <h2 className="font-serif text-2xl font-semibold">Help us reach more health workers</h2>
          <p className="mt-2 max-w-2xl text-sm text-white/80">OfficialCare is free for everyone. NGOs, donors and partners can help keep it online, translated and in more clinics.</p>
          <p className="mt-3 text-sm">Contact <a href="mailto:officialcaremw@gmail.com" className="font-semibold underline">officialcaremw@gmail.com</a> or WhatsApp <a href="https://wa.me/265992587360" className="font-semibold underline">+265 992 587 360</a>.</p>
        </section>
        <p className="text-xs text-ink-2"><Link href="/privacy" className="underline">Privacy policy</Link> · <Link href="/about-officialcare" className="underline">About OfficialCare</Link></p>
      </main>
    </div>
  );
}
