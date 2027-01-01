"use client";

import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import { detectors } from "@/lib/vyper-data";
import { ChartFrame } from "@/components/charts/chart-frame";

const groupMap = detectors.reduce<Record<string, number>>((acc, detector) => {
  const group = detector.category;
  acc[group] = (acc[group] ?? 0) + 1;
  return acc;
}, {});

const data = Object.entries(groupMap).map(([group, count]) => ({ group, count }));

export function DetectorCategoryChart() {
  return (
    <ChartFrame className="h-96 w-full min-w-0" minHeight={220}>
      {({ width, height }) => (
        <BarChart width={width} height={height} data={data} layout="vertical" margin={{ left: 6, right: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.3)" />
          <XAxis type="number" allowDecimals={false} tick={{ fill: "#334155", fontSize: 12 }} />
          <YAxis type="category" dataKey="group" width={112} tick={{ fill: "#334155", fontSize: 10 }} />
          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              border: "1px solid rgba(148,163,184,0.25)",
              background: "rgba(255,255,255,0.95)",
            }}
          />
          <Bar dataKey="count" fill="#0284c7" radius={[8, 8, 0, 0]}>
            <LabelList dataKey="count" position="right" fill="#0f172a" fontSize={12} />
          </Bar>
        </BarChart>
      )}
    </ChartFrame>
  );
}
