import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";

import type { Review } from "../types";

/** The weekly scores as a line, oldest first. */
export function ScoreChart({ reviews }: { reviews: Review[] }) {
  const data = reviews.map((r) => ({ score: Math.round(r.overallScore) }));
  const day = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return (
    <div role="img" aria-label={`Score by week: ${reviews.map((r) => `${day(r.createdAt)} ${Math.round(r.overallScore)}`).join(", ")}`}>
      <div className="h-32">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 3, bottom: 0, left: 3 }}>
            <YAxis hide domain={[(min: number) => Math.max(0, min - 10), (max: number) => Math.min(100, max + 4)]} />
            <Area type="linear" dataKey="score" stroke="var(--level)" strokeWidth={5} strokeLinejoin="miter" fill="var(--tint)" fillOpacity={1} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1.5 flex justify-between text-[0.8125rem] text-muted-foreground">
        <span>{day(reviews[0].createdAt)}</span>
        <span>{`${day(reviews[reviews.length - 1].createdAt)}, ${data[data.length - 1].score}`}</span>
      </div>
    </div>
  );
}
