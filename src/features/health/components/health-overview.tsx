"use client";

import { Activity } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";

import { DateFilter } from "@/components/ui/date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { Bars, Block } from "@/components/ui/plate-parts";
import { goalFor } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/queries";
import { formatDay, monthKey, toDateStr } from "@/features/health/utils";

const CHARTS = [
  { type: "weight", title: "Weight", line: true },
  { type: "steps", title: "Steps, in thousands" },
  { type: "sleep", title: "Sleep" },
  { type: "water", title: "Water" },
  { type: "calories", title: "Calories" },
  { type: "heart_rate", title: "Heart rate", line: true },
];

export function HealthOverview({ userEmail }: { userEmail?: string }) {
  const router = useRouter();
  const { entries } = useHealth({ userEmail });
  const [month, setMonth] = useState(() => monthKey(Date.now()));

  if (!entries.length) {
    return (
      <div className="[column-span:all]">
        <EmptyState
          icon={Activity}
          title="No health data"
          description="Log a value or a workout to see your trends."
          action={{ label: "Add value", onClick: () => router.push("/health/vital/add") }}
        />
      </div>
    );
  }

  const charts = CHARTS.flatMap((c) => {
    // One reading a day: the latest. A line runs up to the chosen month, bars stay inside it.
    const byDay = new Map(
      entries
        .filter((e) => e.type === c.type && (c.line ? monthKey(e.createdAt) <= month : monthKey(e.createdAt) === month))
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((e) => [toDateStr(new Date(e.createdAt)), e]),
    );
    const points = [...byDay.values()].slice(c.line ? -30 : -7);
    return points.length && points.some((p) => monthKey(p.createdAt) === month) ? [{ ...c, points }] : [];
  });

  const filter = <div className="w-52"><DateFilter value={month} onChange={setMonth} variant="month" dataCy="health-overview-month-filter" fitContent /></div>;

  if (!charts.length) {
    return (
      <Block title="Trends" action={filter}>
        <p className="py-4 text-muted-foreground">Nothing logged in this month.</p>
      </Block>
    );
  }

  return charts.map(({ type, title, line, points }, i) => {
    const last = points[points.length - 1];
    const unit = type === "steps" ? "" : ` ${last.unit}`;
    const before = points[points.length - 2];
    const diff = before ? Math.round((last.value - before.value) * 10) / 10 : 0;
    const goal = goalFor(type, last.unit);
    const note = !before
      ? "Log a few more days to see the trend"
      : [goal && `Goal ${goal.toLocaleString()}${unit} a day`, diff ? `${Math.abs(diff).toLocaleString()} ${diff > 0 ? "up" : "down"} on the day before` : "Same as the day before"].filter(Boolean).join(", ");
    return (
      <Block key={type} title={title} action={i === 0 ? filter : undefined} data-cy="metric-card">
        {line && before ? (
          <>
            <div className="h-40" role="img" aria-label={`${title}: ${points.map((p) => `${formatDay(p.createdAt)} ${p.value}${unit}`).join(", ")}`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={points} margin={{ top: 6, right: 3, bottom: 0, left: 3 }}>
                  <YAxis hide domain={["dataMin - 1", "dataMax + 1"]} />
                  <Tooltip
                    cursor={{ stroke: "var(--border)" }}
                    contentStyle={{ background: "var(--popover)", border: 0, color: "var(--popover-foreground)" }}
                    labelFormatter={(n: number) => formatDay(points[n]?.createdAt ?? last.createdAt)}
                    formatter={(v: number) => [`${v}${unit}`, title]}
                  />
                  <Area type="linear" dataKey="value" stroke="var(--level)" strokeWidth={5} strokeLinejoin="miter" fill="var(--tint)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-between text-[0.9375rem] text-muted-foreground">
              <span>{new Date(points[0].createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</span>
              <span>{formatDay(last.createdAt)}, {last.value}</span>
            </div>
          </>
        ) : (
          <Bars
            label={title}
            format={(n) => (type === "steps" ? (n / 1000).toFixed(1) : String(Math.round(n * 10) / 10))}
            data={points.map((p) => ({ label: new Date(p.createdAt).toLocaleDateString("en-US", { weekday: "short" }), value: p.value, now: p === last }))}
          />
        )}
        <p className="pt-1 text-[0.9375rem] text-muted-foreground">{note}</p>
      </Block>
    );
  });
}
