import { cn } from "@/oc/lib/cn";

export const control =
  "w-full rounded-md border border-line-strong bg-white px-3 py-2.5 text-[15px] text-ink focus:border-brand-700 focus:outline-none focus:shadow-focus";

export type Ref = { t: string; a?: string; y?: string; u?: string; chk?: string };

/** A short list section; renders nothing when empty. */
export function ListSection({ title, items, tone }: { title: string; items?: string[] | null; tone?: "refer" | "verify" | "caution" }) {
  if (!items || !items.length) return null;
  return (
    <div className={cn("rounded-md p-3 text-sm", tone === "refer" ? "bg-danger-soft/50" : tone === "verify" ? "bg-warning-soft/60" : tone === "caution" ? "bg-sunken" : "")}>
      <h4 className="font-semibold text-ink">{title}</h4>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-ink">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

/** References with their check status, as in the original. Unknown ids are skipped. */
export function References({ ids, refs }: { ids: string[]; refs: Record<string, Ref> }) {
  const list = [...new Set(ids)].filter((i) => refs[i]);
  if (!list.length) return null;
  return (
    <div className="text-xs text-ink-2">
      <h4 className="text-sm font-semibold text-ink">References</h4>
      <ol className="mt-1 list-decimal space-y-1 pl-5">
        {list.map((i) => { const R = refs[i]!; return <RefItem key={i} r={R} />; })}
      </ol>
    </div>
  );
}

export function RefItem({ r }: { r: Ref }) {
  return (
    <li>
      {[r.a, r.t, r.y].filter(Boolean).join(". ")}.{" "}
      {r.u ? <a className="text-brand-800 underline" href={r.u} target="_blank" rel="noopener noreferrer">Source</a> : null}{" "}
      <span className={cn("ml-1 rounded px-1.5 py-0.5 text-[11px] font-medium", r.chk === "checked" ? "bg-brand-50 text-brand-900" : "bg-warning-soft text-ink")}>
        {r.chk === "checked" ? "Checked against source" : "Needs verification"}
      </span>
    </li>
  );
}

export function Tabs<T extends string>({ label, tabs, value, onChange }: { label: string; tabs: readonly (readonly [T, string])[]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map(([k, l]) => (
        <button key={k} role="tab" type="button" aria-selected={value === k} onClick={() => onChange(k)}
          className={cn("-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium", value === k ? "border-brand-700 text-brand-800" : "border-transparent text-ink-2 hover:text-ink")}>{l}</button>
      ))}
    </div>
  );
}
