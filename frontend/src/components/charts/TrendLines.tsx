"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type TrendSeries = {
  key: string;
  label: string;
  color: string;
};

type TrendLinesProps = {
  data: Array<Record<string, string | number | null>>;
  series: TrendSeries[];
  height?: number;
  unit?: string;
};

export default function TrendLines({
  data,
  series,
  height = 190,
  unit,
}: TrendLinesProps) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 6, right: 8, left: -20, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="hsl(152 20% 90%)"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 10.5, fill: "hsl(156 12% 46%)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={50}
            tick={{ fontSize: 10.5, fill: "hsl(156 12% 46%)" }}
            domain={["auto", "auto"]}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid hsl(152 20% 88%)",
              fontSize: 12,
            }}
            formatter={(value, name) => [
              `${value}${unit ? ` ${unit}` : ""}`,
              String(name),
            ]}
          />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2.3}
              dot={{ r: 2.5, strokeWidth: 1.6, fill: "#fff" }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
