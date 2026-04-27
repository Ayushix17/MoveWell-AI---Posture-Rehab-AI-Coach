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

type ChartDatum = {
  session: string;
  score: number;
  reps: number;
};

export function DashboardTrendChart({ data }: { data: ChartDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
        <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="4 6" />
        <XAxis dataKey="session" stroke="rgba(226,232,240,0.55)" tickLine={false} axisLine={false} />
        <YAxis stroke="rgba(226,232,240,0.55)" tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={{
            background: "rgba(8,17,27,0.96)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "16px",
            color: "#fff",
          }}
        />
        <Line type="monotone" dataKey="score" stroke="#73f1c6" strokeWidth={3} dot={{ r: 4 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
