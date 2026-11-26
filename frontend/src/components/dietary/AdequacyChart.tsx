"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { round, type AdequacyRow } from "@/lib/nutrients";

const STATUS_COLORS = {
  below: "#b45309",
  within: "#0f5c3f",
  above: "#1d4ed8",
  unknown: "#94a3b8",
} as const;

type AdequacyChartProps = {
  rows?: AdequacyRow[];
};

/** Percentage adequacy bars, with the reference line at 100% of the selected standard. */
export default function AdequacyChart({ rows = [] }: AdequacyChartProps) {
  const data = rows
    .filter((row) => row.percent !== null && Number.isFinite(row.percent))
    .map((row) => ({
      name: row.label.replace(/,.*/, ""),
      percent: round(Math.min(row.percent ?? 0, 200), 0) ?? 0,
      actual: row.percent,
      status: row.status,
      unit: row.unit,
    }));

  if (!data.length) {
    return (
      <p className="rounded-xl border border-dashed border-border p-3 text-[11.5px] text-muted-foreground">
        No nutrient can be compared yet: either the intake or the reference values
        have missing entries.
      </p>
    );
  }

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ left: 4, right: 12, top: 4, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8e5" />
          <XAxis
            type="number"
            domain={[0, 200]}
            tickFormatter={(value: number) => `${value}%`}
            tick={{ fontSize: 10 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={104}
            tick={{ fontSize: 10 }}
          />
          <Tooltip
            formatter={(value, _name, item) => {
              const payload = item?.payload as { actual?: number } | undefined;
              return [
                `${round(payload?.actual ?? Number(value), 0) ?? "—"}% of reference`,
                "Adequacy",
              ];
            }}
            contentStyle={{ fontSize: 11, borderRadius: 10 }}
          />
          <ReferenceLine x={100} stroke="#0f172a" strokeDasharray="4 4" />
          <Bar dataKey="percent" radius={[0, 4, 4, 0]} barSize={12}>
            {data.map((entry) => (
              <Cell
                key={entry.name}
                fill={STATUS_COLORS[entry.status] ?? STATUS_COLORS.unknown}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="mt-1 text-[10.5px] text-muted-foreground">
        Bars stop at 200% for readability; the table shows the exact percentage.
        Intake is compared with the chosen reference standard only, and dietary
        intake alone does not diagnose a deficiency.
      </p>
    </div>
  );
}
