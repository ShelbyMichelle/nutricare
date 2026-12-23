import { asc, count, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { clinics, usageCounts, userProfiles } from "@/lib/schema";
import type { ImpactData } from "@/oc/features/impact/impact-view";
import { USAGE_TOOLS, monthKey, type UsageTool } from "@/oc/lib/usage/tools";

/** Totals for the public impact page, built only from anonymous counts and account numbers. */
export async function loadImpact(now = new Date()): Promise<ImpactData> {
  const [rows, [pros], [orgs]] = await Promise.all([
    db.select().from(usageCounts).orderBy(asc(usageCounts.month)),
    db.select({ n: count() }).from(userProfiles).where(inArray(userProfiles.roleSelected, ["professional", "student", "clinic_admin"])),
    db.select({ n: count() }).from(clinics),
  ]);
  const byTool = Object.fromEntries(Object.keys(USAGE_TOOLS).map((k) => [k, 0])) as Record<UsageTool, number>;
  const perMonth = new Map<string, number>();
  for (const r of rows) {
    if (r.tool in byTool) byTool[r.tool as UsageTool] += r.count;
    perMonth.set(r.month, (perMonth.get(r.month) ?? 0) + r.count);
  }
  const current = monthKey(now);
  const months: { month: string; count: number }[] = [];
  const [y, m] = current.split("-").map(Number) as [number, number];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    months.push({ month: key, count: perMonth.get(key) ?? 0 });
  }
  return {
    total: [...perMonth.values()].reduce((a, b) => a + b, 0),
    thisMonth: perMonth.get(current) ?? 0,
    byTool,
    months,
    professionals: pros?.n ?? 0,
    organisations: orgs?.n ?? 0,
    since: rows[0]?.month ?? null,
  };
}
