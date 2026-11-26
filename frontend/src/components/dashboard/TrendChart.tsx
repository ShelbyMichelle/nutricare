"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type TrendPoint = {
  date: string;
  [key: string]: string | number;
};

type TrendChartProps = {
  data: TrendPoint[];
  dataKey: string;
  unit?: string;
  color?: string;
  height?: number;
};

export default function TrendChart({
  data,
  dataKey,
  unit,
  color = "hsl(158 46% 24%)",
  height = 220,
}: TrendChartProps) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id={`fill-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="hsl(152 20% 90%)"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "hsl(156 12% 46%)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={52}
            domain={["dataMin - 2", "dataMax + 2"]}
            tick={{ fontSize: 11, fill: "hsl(156 12% 46%)" }}
            unit={unit ? ` ${unit}` : undefined}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid hsl(152 20% 88%)",
              fontSize: 12,
              boxShadow: "0 12px 28px -18px rgba(10,46,34,.4)",
            }}
            formatter={(value) => [
              `${value}${unit ? ` ${unit}` : ""}`,
              dataKey,
            ]}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2.4}
            fill={`url(#fill-${dataKey})`}
            dot={{ r: 3, strokeWidth: 2, fill: "#fff" }}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
