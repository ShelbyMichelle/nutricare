"use client";

import { useMemo } from "react";
import { referenceCurves, type GrowthAssessment, type GrowthResult } from "@/oc/lib/clinical/growth/assess";
import { REFERENCES, type Indicator, type Sex } from "@/oc/lib/clinical/growth/references";
import { DAYS_PER_MONTH } from "@/oc/lib/clinical/growth/dates";
import { INDICATOR_NAME } from "@/oc/features/assess/child/growth";

const ZS = [-3, -2, -1, 0, 1, 2, 3];
const COLOURS: Record<number, string> = { [-3]: "#b8382b", [-2]: "#c4650c", [-1]: "#9aa69f", 0: "#1f5a40", 1: "#9aa69f", 2: "#c4650c", 3: "#b8382b" };
const CHARTED: readonly Indicator[] = ["wfa", "hfa", "wfl", "wfh", "bmi", "hca", "wfa07", "hfa07", "bmi07"];

interface Curve { x: number; vals: Record<number, number> }

/** x-axis value: months for age tables (2006 keys are days), centimetres for weight-for-length/height. */
function xOf(ind: Indicator, key: number): number {
  if (ind === "wfl" || ind === "wfh") return key;
  if (ind.endsWith("07")) return key; // WHO 2007 tables are keyed in completed months
  return key / DAYS_PER_MONTH;
}

const monthLabel = (m: number) => (m < 24 ? String(Math.round(m)) : `${+(m / 12).toFixed(1)}y`);

function Chart({ ind, sex, result, pointX }: { ind: Indicator; sex: Sex; result: GrowthResult; pointX: number }) {
  const curves: Curve[] = useMemo(() => {
    const step = Math.max(1, Math.round(REFERENCES[ind][sex].length / 80));
    return referenceCurves(ind, sex, step, ZS).map((c) => ({ x: xOf(ind, c.key), vals: c.values }));
  }, [ind, sex]);
  const W = 340, H = 220, L = 38, R = 44, T = 10, B = 30;
  const xs = curves.map((c) => c.x);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const ys = curves.flatMap((c) => [c.vals[-3]!, c.vals[3]!]);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const sx = (x: number) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - R);
  const sy = (y: number) => H - B - ((y - y0) / (y1 - y0 || 1)) * (H - T - B);
  const byLength = ind === "wfl" || ind === "wfh";
  const label = INDICATOR_NAME[ind] ?? ind;
  const ticks = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const y = result.measurement!;
  const inside = pointX >= x0 && pointX <= x1;
  return (
    <figure className="m-0 rounded-lg border border-line bg-white p-3">
      <figcaption className="mb-1 text-sm font-semibold">{label} ({sex === "F" ? "girls" : "boys"})</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${label} chart with WHO curves from -3 to +3 SD${result.z != null ? `; the child is at z ${result.z.toFixed(2)}` : ""}`}>
        {ticks(y0, y1, 4).map((t) => (
          <g key={`y${t}`}>
            <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke="#e4e8e2" strokeWidth={0.6} />
            <text x={L - 4} y={sy(t) + 3} textAnchor="end" fontSize={8} fill="#5b6a62">{t.toFixed(y1 < 30 ? 1 : 0)}</text>
          </g>
        ))}
        {ticks(x0, x1, 4).map((t) => (
          <text key={`x${t}`} x={sx(t)} y={H - B + 12} textAnchor="middle" fontSize={8} fill="#5b6a62">{byLength ? t.toFixed(0) : monthLabel(t)}</text>
        ))}
        <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" fontSize={8} fill="#5b6a62">{byLength ? "Length or height (cm)" : "Age (months; years from 24 months)"}</text>
        <text x={9} y={(T + H - B) / 2} fontSize={8} fill="#5b6a62" transform={`rotate(-90 9 ${(T + H - B) / 2})`} textAnchor="middle">{result.unit ?? ""}</text>
        {ZS.map((z) => (
          <g key={z}>
            <polyline fill="none" stroke={COLOURS[z]} strokeWidth={z === 0 ? 1.6 : 1} strokeDasharray={Math.abs(z) === 1 ? "3 2" : undefined}
              points={curves.map((c) => `${sx(c.x).toFixed(1)},${sy(c.vals[z]!).toFixed(1)}`).join(" ")} />
            <text x={W - R + 3} y={sy(curves[curves.length - 1]!.vals[z]!) + 3} fontSize={8} fill={COLOURS[z]}>{z > 0 ? `+${z}` : z}</text>
          </g>
        ))}
        {inside ? <circle cx={sx(pointX)} cy={sy(Math.min(Math.max(y, y0 - (y1 - y0) * 0.05), y1 + (y1 - y0) * 0.05))} r={4.5} fill="#13371b" stroke="#fff" strokeWidth={1.5} /> : null}
      </svg>
    </figure>
  );
}

/** WHO growth charts with the child's point: one chart for each indicator that has a result for this age. */
export function GrowthCharts({ sex, assessment }: { sex: Sex; assessment: GrowthAssessment }) {
  const ageDays = assessment.ageDaysUsed;
  const older = ageDays > 1856;
  const have = assessment.results.filter((r) => CHARTED.includes(r.indicator as Indicator) && r.measurement != null && r.z != null);
  if (have.length === 0) return null;
  return (
    <section aria-label="WHO growth charts" className="grid gap-3 md:grid-cols-2">
      {have.map((r) => {
        const ind = r.indicator as Indicator;
        const byLength = ind === "wfl" || ind === "wfh";
        const x = byLength ? (assessment.lengthHeightAdjustedCm ?? NaN) : older ? Math.floor(ageDays / DAYS_PER_MONTH) : ageDays / DAYS_PER_MONTH;
        return <Chart key={ind} ind={ind} sex={sex} result={r} pointX={x} />;
      })}
    </section>
  );
}
