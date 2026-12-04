"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type AgeGrowthIndicator,
  type GrowthSex,
  indicatorAgeMax,
  WHO_LMS_SOURCE,
  whoAgeReferenceCurves,
} from "@/lib/who-growth";
import { fmtNumber } from "@/lib/format";

export type GrowthPlotPoint = {
  ageMonths: number;
  value: number;
  label?: string;
};

const INDICATORS: Array<{
  key: AgeGrowthIndicator;
  label: string;
  unit: string;
  digits: number;
}> = [
  { key: "wfa", label: "Weight-for-age", unit: "kg", digits: 2 },
  { key: "lfa", label: "Length/height-for-age", unit: "cm", digits: 1 },
  { key: "bfa", label: "BMI-for-age", unit: "kg/m²", digits: 1 },
  { key: "hcfa", label: "Head circumference", unit: "cm", digits: 1 },
];

const SD_LINES: Array<{
  key: "sd_m3" | "sd_m2" | "sd_0" | "sd_p2" | "sd_p3";
  label: string;
  color: string;
  width: number;
  dash?: string;
}> = [
  { key: "sd_m3", label: "−3 SD", color: "hsl(0 55% 55%)", width: 1.2, dash: "4 3" },
  { key: "sd_m2", label: "−2 SD", color: "hsl(32 80% 48%)", width: 1.2, dash: "4 3" },
  { key: "sd_0", label: "Median", color: "hsl(158 40% 32%)", width: 1.8 },
  { key: "sd_p2", label: "+2 SD", color: "hsl(32 80% 48%)", width: 1.2, dash: "4 3" },
  { key: "sd_p3", label: "+3 SD", color: "hsl(0 55% 55%)", width: 1.2, dash: "4 3" },
];

function ticksForMax(max: number) {
  if (max <= 60) return [0, 6, 12, 18, 24, 36, 48, 60];
  if (max <= 120) return [0, 24, 48, 72, 96, 120];
  return [0, 24, 60, 120, 156, 192, 228];
}

type GrowthChartProps = {
  sex: GrowthSex;
  weightPoints: GrowthPlotPoint[];
  lengthPoints: GrowthPlotPoint[];
  bmiPoints?: GrowthPlotPoint[];
  headPoints?: GrowthPlotPoint[];
  height?: number;
};

export default function GrowthChart({
  sex,
  weightPoints,
  lengthPoints,
  bmiPoints = [],
  headPoints = [],
  height = 260,
}: GrowthChartProps) {
  const [indicator, setIndicator] = useState<AgeGrowthIndicator>(() => {
    if (weightPoints.length) return "wfa";
    if (lengthPoints.length) return "lfa";
    if (bmiPoints.length) return "bfa";
    if (headPoints.length) return "hcfa";
    return "wfa";
  });
  const meta = INDICATORS.find((i) => i.key === indicator)!;
  const ageMax = indicatorAgeMax(indicator) ?? 228;
  const pointsByKey: Record<AgeGrowthIndicator, GrowthPlotPoint[]> = {
    wfa: weightPoints,
    lfa: lengthPoints,
    bfa: bmiPoints,
    hcfa: headPoints,
  };
  const points = pointsByKey[indicator];

  const curves = useMemo(
    () => whoAgeReferenceCurves(indicator, sex),
    [indicator, sex],
  );

  const scatter = useMemo(
    () =>
      points
        .filter(
          (p) => p.ageMonths >= 0 && p.ageMonths <= ageMax && p.value > 0,
        )
        .map((p) => ({
          x: Number(p.ageMonths.toFixed(1)),
          y: Number(p.value.toFixed(2)),
          label: p.label,
        })),
    [points, ageMax],
  );

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {INDICATORS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setIndicator(item.key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                indicator === item.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="text-[10.5px] text-muted-foreground">
          WHO 0–{ageMax} mo · {sex === "male" ? "boys" : "girls"} · {meta.unit}
        </span>
      </div>

      {scatter.length === 0 ? (
        <p className="grid h-[190px] place-items-center text-[12px] text-muted-foreground">
          No {meta.label.toLowerCase()} points in the 0–{ageMax} month window
          yet. Add measurements on assessments with a date of birth on the
          patient record.
        </p>
      ) : (
        <div style={{ height }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              margin={{ top: 8, right: 12, left: -8, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(152 20% 90%)"
                vertical={false}
              />
              <XAxis
                type="number"
                dataKey="x"
                domain={[0, ageMax]}
                ticks={ticksForMax(ageMax)}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10.5, fill: "hsl(156 12% 46%)" }}
                label={{
                  value: "Completed months",
                  position: "insideBottom",
                  offset: -2,
                  style: { fontSize: 10, fill: "hsl(156 12% 46%)" },
                }}
              />
              <YAxis
                type="number"
                dataKey="y"
                tickLine={false}
                axisLine={false}
                width={42}
                tick={{ fontSize: 10.5, fill: "hsl(156 12% 46%)" }}
                domain={["auto", "auto"]}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid hsl(152 20% 88%)",
                  fontSize: 12,
                }}
                formatter={(value, name) => {
                  const n = typeof value === "number" ? value : Number(value);
                  return [
                    `${fmtNumber(n, meta.digits)} ${meta.unit}`,
                    String(name),
                  ];
                }}
                labelFormatter={(label) => `${label} mo`}
              />
              {SD_LINES.map((line) => (
                <Line
                  key={line.key}
                  data={curves}
                  type="monotone"
                  dataKey={line.key}
                  name={line.label}
                  stroke={line.color}
                  strokeWidth={line.width}
                  strokeDasharray={line.dash}
                  dot={false}
                  isAnimationActive={false}
                  legendType="none"
                />
              ))}
              <Scatter
                data={scatter}
                name="Patient"
                fill="hsl(158 46% 24%)"
                line={{ stroke: "hsl(158 46% 24%)", strokeWidth: 1.6 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="mt-2 text-[10.5px] leading-relaxed text-muted-foreground">
        Reference curves from bundled WHO LMS tables. {WHO_LMS_SOURCE} Not a
        diagnostic device. Fenton preterm LMS requires a separate licence
        drop-in.
      </p>
    </div>
  );
}
