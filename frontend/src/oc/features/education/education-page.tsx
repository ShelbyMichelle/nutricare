"use client";

import Link from "next/link";
import { printPage } from "@/oc/lib/share/print-page";
import { useMemo, useState } from "react";
import { countUse } from "@/oc/lib/usage/count";
import { Button } from "@/oc/components/ui/button";
import topicsData from "@/oc/lib/data/education/topics.json";
import refsData from "@/oc/lib/data/education/refs.json";
import chichewaData from "@/oc/lib/data/education/chichewa.json";
import { control } from "@/oc/features/knowledge/shared";
import { cn } from "@/oc/lib/cn";

type Food = [string, string, (string[] | string)?];
type Ref = [string, string, string, string, string?, string?, string?];
export type Topic = {
  k: string; t: string; n: string; g: string; tier: string; due: string; kw: string[]; what: string; rel: string; can: string; km: string[];
  inc: Food[]; lim: Food[]; meals: [string, string[], string?][]; mods: [string, string?][]; tips: string[]; faq: [string, string][]; myth: [string, string][];
  tb: string[]; red: string[]; cl: { dx: string; tiern?: string; nut: [string, string, string?][]; cmods: [string, string?][]; ind: string[]; ref: string[]; med: string[]; mon: [string, string?, string?][]; co: [string, string][]; fu: string[] } | Record<string, never>;
  src: Ref[]; ages: string[]; cat: string;
  dx?: number; ltd?: boolean; ltdTag?: string; ltdTxt?: string; asmt?: string[]; care?: [string, string][]; food?: string[]; edu?: string[]; prec?: string[]; mon?: string[]; refs?: Ref[];
};
export const TOPICS = topicsData as unknown as Topic[];
const R = refsData as unknown as { refs: Record<"national" | "guidelines" | "food" | "education" | "summaries", Ref[]>; groups: Record<string, string>; kinds: Record<string, string> };
/** Chichewa (Chinyanja) versions of the main family handouts: summary, key messages and danger signs. */
type Ny = { title: string; what: string; km: string[]; red: string[] };
const NY = chichewaData as Record<string, Ny>;
export const CHICHEWA_TOPICS = Object.keys(NY);
const DX_LTD = "Evidence is limited / no condition-specific nutrition guideline identified.";
const AGES = { all: "All", adult: "Adult", paed: "Paediatric" } as const;

const cats = () => { const seen: string[] = []; for (const r of TOPICS) if (r.cat && !seen.includes(r.cat)) seen.push(r.cat); return seen; };
const groupLabel = (r: Topic) => r.dx ? (r.ages.includes("adult") && r.ages.includes("paed") ? "Adults and children" : r.ages.includes("paed") ? "Children" : "Adults") + " · " + r.cat : R.groups[r.g] ?? "";

/**
 * Nutrition education topics and the diagnosis library (78 records from the
 * original), shown as written, with sources. Read-only reference content:
 * nothing about a patient is entered here.
 */
export function EducationPage({ initialTopic, openTopics = null }: { initialTopic?: string; openTopics?: string[] | null }) {
  const isOpen = (k: string) => !openTopics || openTopics.includes(k);
  const [q, setQ] = useState("");
  const [age, setAge] = useState<keyof typeof AGES>("all");
  const [cat, setCat] = useState("");
  const [open, setOpen] = useState<string | null>(initialTopic && TOPICS.some((t) => t.k === initialTopic) && isOpen(initialTopic) ? initialTopic : null);
  const go = (k: string | null) => { setOpen(k); window.scrollTo(0, 0); if (k) countUse("education"); };
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return TOPICS.filter((r) => (!s || (r.t + " " + r.n + " " + r.kw.join(" ")).toLowerCase().includes(s)) && (!cat || r.cat === cat) && (age === "all" || r.ages.includes(age)));
  }, [q, cat, age]);

  if (open === "refs") return <AllRefs onBack={() => go(null)} />;
  const topic = open ? TOPICS.find((t) => t.k === open) : null;
  if (topic) return <TopicView r={topic} onBack={() => go(null)} onRefs={() => go("refs")} />;

  const active = q.trim() || cat || age !== "all";
  const card = (r: Topic) => !isOpen(r.k) ? (
    <li key={r.k}>
      <Link href="/billing?need=educationFull" className="block h-full rounded-lg border border-dashed border-line bg-sunken p-4 text-ink-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide">{groupLabel(r)} · Starter plan</span>
        <span className="block font-semibold">{r.t}</span>
      </Link>
    </li>
  ) : (
    <li key={r.k}>
      <button type="button" onClick={() => go(r.k)} className="block h-full w-full rounded-lg border border-line bg-white p-4 text-left shadow-e1 hover:border-brand-300">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-800">{groupLabel(r)}</span>
        <span className="block font-semibold text-ink">{r.t}</span>
        <span className="block text-sm text-ink-2">{r.n}</span>
      </button>
    </li>
  );
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">Short, guideline-informed guidance to share with patients and caregivers, and a diagnosis library for adults and children. Tap a topic: the summary comes first and the details open only when you need them.</p>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ed_q">Search
          <input id="ed_q" type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} className={control} placeholder="e.g. CKD, preeclampsia, cerebral palsy" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ed_a">Age group
          <select id="ed_a" value={age} onChange={(e) => setAge(e.target.value as keyof typeof AGES)} className={control}>{Object.entries(AGES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ed_c">Clinical category
          <select id="ed_c" value={cat} onChange={(e) => setCat(e.target.value)} className={control}><option value="">All categories</option>{cats().map((c) => <option key={c}>{c}</option>)}</select>
        </label>
      </div>
      {active ? (
        <>
          <p role="status" className="text-sm text-ink-2">{list.length} {list.length === 1 ? "topic" : "topics"}</p>
          {list.length ? <ul className="grid gap-2 sm:grid-cols-2">{list.map(card)}</ul> : <p className="text-sm text-ink-2">No topic matches. Try a common name or an abbreviation such as CKD, GORD or ADHD.</p>}
        </>
      ) : (
        <>
          <h2 className="text-lg font-semibold">Patient education topics</h2>
          <ul className="grid gap-2 sm:grid-cols-2">{TOPICS.filter((r) => !r.dx).map(card)}</ul>
          <h2 className="pt-2 text-lg font-semibold">Diagnosis library</h2>
          <p className="text-sm text-ink-2">Adult and paediatric diagnoses grouped by clinical category.</p>
          {cats().map((c) => { const rs = TOPICS.filter((r) => r.dx && r.cat === c); if (!rs.length) return null; return (
            <details key={c} className="rounded-lg border border-line bg-white p-4 shadow-e1">
              <summary className="cursor-pointer font-medium">{c} ({rs.length})</summary>
              <ul className="mt-2 flex flex-wrap gap-2">{rs.map((r) => <li key={r.k}>{isOpen(r.k) ? <Button type="button" variant="secondary" size="sm" onClick={() => go(r.k)}>{r.t}</Button> : <Link href="/billing?need=educationFull" className="inline-flex min-h-9 items-center rounded-md border border-dashed border-line px-3 text-sm text-ink-2">{r.t} (Starter plan)</Link>}</li>)}</ul>
            </details>
          ); })}
        </>
      )}
      <p className="text-xs text-ink-2">
        Informed by Malawi Ministry of Health guidelines first, then WHO and other international guidelines. International guidance is labelled as such and is not Malawi Ministry of Health policy. Education supports, and does not replace, the clinician’s assessment and prescriptions.{" "}
        <button type="button" className="font-medium text-brand-800 underline" onClick={() => go("refs")}>Clinical references and guidelines</button>
      </p>
    </div>
  );
}

function Sec({ title, children, tone, show = true }: { title: string; children: React.ReactNode; tone?: "warn" | "clin"; show?: boolean }) {
  if (!show) return null;
  return (
    <details className={cn("rounded-lg border bg-white p-4 shadow-e1 print:border-0 print:p-0 print:shadow-none", tone === "warn" ? "border-danger/40" : "border-line")} open={tone === "warn"}>
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <div className="mt-2 space-y-2 text-sm">{children}</div>
    </details>
  );
}
const Ul = ({ items }: { items: string[] }) => <ul className="list-disc space-y-1 pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
const Pair = ({ a, b, c }: { a: string; b: React.ReactNode; c?: React.ReactNode }) => <div><b>{a}</b><div>{b}</div>{c ? <div className="text-xs text-ink-2">{c}</div> : null}</div>;

function ChichewaCard({ ny }: { ny: Ny }) {
  return (
    <section lang="ny" aria-label="Chichewa" className="space-y-2 rounded-lg border-2 border-brand-700 bg-white p-5 shadow-e1">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-800">Chichewa</span>
      <h2 className="text-xl font-semibold">{ny.title}</h2>
      <p>{ny.what}</p>
      <h3 className="font-semibold">Mfundo zofunika</h3>
      <Ul items={ny.km} />
      <h3 className="font-semibold text-danger">Zizindikiro zoopsa: pitani kuchipatala</h3>
      <Ul items={ny.red} />
    </section>
  );
}

function TopicView({ r, onBack, onRefs }: { r: Topic; onBack: () => void; onRefs: () => void }) {
  const ny = NY[r.k];
  const [lang, setLang] = useState<"en" | "ny">("en");
  const tierNote = r.dx || r.tier === "clinician_approval_required" ? "Use after a clinician has confirmed the diagnosis." : r.tier === "specialist_only" ? "Specialist topic: share on the advice of the kidney care team." : null;
  const cl = r.cl as Extract<Topic["cl"], { dx: string }>;
  const header = (
    <section className="space-y-2 rounded-lg border border-line bg-white p-5 shadow-e1">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-800">{groupLabel(r)}</span>
      <h2 className="text-xl font-semibold">{r.n}</h2>
      {tierNote ? <p className="rounded-md bg-brand-50 p-2 text-sm text-brand-900">{tierNote}</p> : null}
      {r.dx && (r.ltd || r.ltdTag) ? <p className="rounded-md bg-warning-soft p-2 text-sm"><b>{r.ltdTag || DX_LTD}</b> {r.ltdTxt || "Advice here is limited to safe general assessment, support and referral."}</p> : null}
      <p>{r.what}</p><p>{r.rel}</p>
      <h3 className="font-semibold">Key messages</h3>
      <Ul items={r.dx ? r.km : r.km.slice(0, 3)} />
    </section>
  );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 print:hidden">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>← All topics</Button>
        <Button type="button" variant="secondary" size="sm" onClick={printPage}>Print handout</Button>
        {ny ? (
          <div role="group" aria-label="Language" className="inline-flex rounded-full border border-line-strong bg-white p-0.5 text-sm">
            {([["en", "English"], ["ny", "Chichewa"]] as const).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={lang === k} onClick={() => setLang(k)}
                className={cn("rounded-full px-3 py-1 font-medium", lang === k ? "bg-brand-800 text-white" : "text-ink-2 hover:text-ink")}>{l}</button>
            ))}
          </div>
        ) : null}
      </div>
      {ny && lang === "ny" ? <ChichewaCard ny={ny} /> : null}
      {header}
      {r.dx ? (
        <>
          <Sec title="Nutrition assessment" show={!!r.asmt?.length}><Ul items={r.asmt!} /></Sec>
          <Sec title="Nutrition care principles" show={!!r.care?.length}>{r.care!.map(([a, b]) => <Pair key={a} a={a} b={b} />)}</Sec>
          <Sec title="Food ideas (Malawi examples)" show={!!r.food?.length}><p className="text-xs text-ink-2">General education examples, not prescriptions. Not every food suits every kidney, swallowing, allergy or metabolic condition: follow the clinician’s or dietitian’s plan.</p><Ul items={r.food!} /></Sec>
          <Sec title="Patient and caregiver education" show={!!r.edu?.length}><Ul items={r.edu!} /></Sec>
          <Sec title="Precautions and referral" tone="warn" show={!!r.prec?.length}><Ul items={r.prec!} /><p className="text-xs text-ink-2">Nutrition education must never delay emergency care.</p></Sec>
          <Sec title="Monitoring and follow-up" show={!!r.mon?.length}><Ul items={r.mon!} /></Sec>
          <section className="rounded-lg border border-line bg-white p-4 text-sm shadow-e1">
            <h3 className="font-semibold">References for this topic</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">{(r.refs ?? []).map((x) => (
              <li key={x[0] + x[1]}><b>{x[1]}</b>. {x[2]}. {x[3]}. {x[5] ? <span className="text-ink-2">Section: {x[5]}. </span> : null}<span className="rounded bg-sunken px-1.5 text-[11px]">{R.kinds[x[6] ?? ""] ?? ""}</span>{" "}{x[4] ? <a className="text-brand-800 underline" href={x[4]} target="_blank" rel="noopener noreferrer">Source</a> : null}</li>
            ))}</ol>
            <p className="mt-2 text-xs text-ink-2">Statements in the care principles show their source in brackets. Food ideas and education points are general education with Malawi examples, not prescriptions. International guidance is not Malawi Ministry of Health policy: check current Malawi protocols.</p>
          </section>
        </>
      ) : (
        <>
          <Sec title="All key messages"><Ul items={r.km} /></Sec>
          <Sec title="What food can and cannot do" show={!!r.can}><p>{r.can}</p></Sec>
          <Sec title="Foods to choose more often" show={!!r.inc.length}>{r.inc.map((f) => <Pair key={f[0]} a={f[0]} b={f[1]} c={Array.isArray(f[2]) && f[2].length ? "Malawi examples: " + f[2].join(", ") : null} />)}</Sec>
          <Sec title="Foods to limit or ask about" show={!!r.lim.length}>{r.lim.map((f) => <Pair key={f[0]} a={f[0]} b={f[1]} c={typeof f[2] === "string" ? f[2] : null} />)}</Sec>
          <Sec title="Meal ideas (examples, not prescriptions)" show={!!r.meals.length}>{r.meals.map((m) => <Pair key={m[0]} a={m[0]} b={m[1].join("; ")} c={m[2]} />)}</Sec>
          <Sec title="Changes to eating" show={!!r.mods.length}><Ul items={r.mods.map((m) => m[0] + (m[1] ? " (" + m[1] + ")" : ""))} /></Sec>
          <Sec title="Shopping and cooking tips" show={!!r.tips.length}><Ul items={r.tips} /></Sec>
          <Sec title="Questions people ask" show={!!r.faq.length}>{r.faq.map((x) => <Pair key={x[0]} a={x[0]} b={x[1]} />)}</Sec>
          <Sec title="Myths and facts" show={!!r.myth.length}>{r.myth.map((m) => <div key={m[0]}><div><b>Myth: </b>{m[0]}</div><div><b>Fact: </b>{m[1]}</div></div>)}</Sec>
          <Sec title="Check understanding (teach-back)" show={!!r.tb.length}><Ul items={r.tb} /></Sec>
          <Sec title="Warning signs: get help" tone="warn" show={!!r.red.length}><Ul items={r.red} /></Sec>
          {cl && cl.dx !== undefined ? (
            <Sec title="For clinicians" tone="clin">
              <p>{cl.dx}</p>{cl.tiern ? <p className="text-xs text-ink-2">{cl.tiern}</p> : null}
              {cl.nut?.length ? <div><h4 className="font-semibold">Nutrients and reference values</h4>{cl.nut.map((n) => <Pair key={n[0]} a={n[0]} b={n[1]} c={n[2]} />)}</div> : null}
              {cl.cmods?.length ? <div><h4 className="font-semibold">Clinician-directed changes</h4><Ul items={cl.cmods.map((m) => m[0] + (m[1] ? " (" + m[1] + ")" : ""))} /></div> : null}
              {cl.ind?.length ? <div><h4 className="font-semibold">Individualise</h4><Ul items={cl.ind} /></div> : null}
              {cl.ref?.length ? <div><h4 className="font-semibold">Referral</h4><Ul items={cl.ref} /></div> : null}
              {cl.med?.length ? <div><h4 className="font-semibold">Medicines and food</h4><Ul items={cl.med} /></div> : null}
              {cl.mon?.length ? <div><h4 className="font-semibold">Monitoring</h4><Ul items={cl.mon.map((m) => m[0] + (m[1] ? " | who: " + m[1] : "") + (m[2] ? " | when: " + m[2] : ""))} /></div> : null}
              {cl.co?.length ? <div><h4 className="font-semibold">Other conditions</h4><Ul items={cl.co.map((c) => c[0] + ": " + c[1])} /></div> : null}
              {cl.fu?.length ? <div><h4 className="font-semibold">For local confirmation</h4><Ul items={cl.fu} /></div> : null}
            </Sec>
          ) : null}
          <Sec title="Sources" show={!!r.src.length}><ul className="space-y-1">{r.src.map((s) => <li key={s[0] + s[1]}><b>{s[0]} </b>{s[1]}. {s[2]}. {s[3]}.</li>)}</ul></Sec>
        </>
      )}
      <p className="text-xs text-ink-2">Content review due {r.due.slice(0, 7)}. Patient text in English. <button type="button" className="font-medium text-brand-800 underline print:hidden" onClick={onRefs}>Clinical references and guidelines</button></p>
    </div>
  );
}

function AllRefs({ onBack }: { onBack: () => void }) {
  const item = (x: Ref) => (
    <li key={x[0] + x[1]}><b>{x[1]}</b>. {x[2]}. {x[3]}. {x[4] && x[4] !== "current" ? <span className="rounded bg-warning-soft px-1.5 text-[11px]">{x[4] === "superseded" ? "Superseded" : "Historical"}</span> : null}{" "}{x[5] ? <a className="text-brand-800 underline" href={x[5]} target="_blank" rel="noopener noreferrer">Source</a> : null}</li>
  );
  const sec = (h: string, list: Ref[], note?: string) => (
    <section className="rounded-lg border border-line bg-white p-5 text-sm shadow-e1"><h3 className="font-semibold">{h}</h3>{note ? <p className="text-xs text-ink-2">{note}</p> : null}<ul className="mt-2 list-disc space-y-1 pl-5">{list.map(item)}</ul></section>
  );
  return (
    <div className="space-y-3">
      <Button type="button" variant="ghost" size="sm" onClick={onBack}>← Education</Button>
      <section className="space-y-2 rounded-lg border border-line bg-white p-5 shadow-e1">
        <h2 className="text-xl font-semibold">Clinical references and guidelines</h2>
        <p className="text-sm">OfficialCare’s assessments, calculations, nutrition diagnoses, recommendations and patient education are informed by the documents below. Malawi national guidance is applied first; international guidelines are used where national guidance is absent or incomplete.</p>
        <p className="text-xs text-ink-2">Listing a document does not mean its issuing organisation has approved, certified or endorsed OfficialCare.</p>
      </section>
      {sec("Malawi national guidelines and documents", R.refs.national, "Ministry of Health and Government of Malawi documents. Superseded and historical documents are kept only where noted in the topic.")}
      {sec("International clinical guidelines", R.refs.guidelines)}
      {sec("Food composition", R.refs.food)}
      {sec("Fact sheets and general educational sources", R.refs.education)}
      {sec("Summaries used to read guideline content", R.refs.summaries)}
      <section className="rounded-lg border border-line bg-white p-5 text-sm shadow-e1">
        <h3 className="font-semibold">Content that needs professional judgement</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>All results are clinical decision support and must be reviewed by a qualified clinician before use.</li>
          <li>Education topics list items “For local confirmation” in their clinician notes (for example the antenatal iron regimen, supplementary food products and programme food support). Confirm these against current local protocols.</li>
          <li>Patient education is in English. Chichewa versions of six family handouts (child feeding, pregnancy, diarrhoea, SAM recovery at home, anaemia and type 2 diabetes) are available with the English/Chichewa switch on those topics.</li>
        </ul>
      </section>
    </div>
  );
}
