import { Award, Clock, StickyNote, TrendingUp } from "lucide-react";

import { Block, Row, Stat } from "@/components/ui/plate-parts";
import type { WorkDay } from "@/db/types";
import type { WorkSchedule } from "@/lib/prefs/types";
import { capitalizeFirst } from "@/lib/utils";
import { fromLocalDateKey } from "@/utils/date-key";
import { metricLabels } from "../constants";
import type { Review, ReviewMetrics } from "../types";
import { dayStats, summarizeWork } from "../utils/work-history";
import { ReviewRow, reviewTitle } from "./review-row";
import { ScoreChart } from "./score-chart";

const round = (n: number) => Math.round(n * 10) / 10;

/** Monday at midnight, `back` weeks ago. */
export function weekStart(back = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - back * 7);
  return d.getTime();
}

/** Hours, efficiency and overtime of this week's imported work days. */
function WeekStats({ days, last, schedule }: { days: WorkDay[]; last: WorkDay[]; schedule: WorkSchedule | null }) {
  const week = summarizeWork(days);
  const before = summarizeWork(last).efficiency;
  const planned = schedule ? schedule.dailyHours * schedule.weekdays.length : 0;
  const longest = days.map((day) => ({ day, overtime: dayStats(day).overtime })).sort((a, b) => b.overtime - a.overtime)[0];
  const change = week.efficiency !== null && before !== null ? Math.round((week.efficiency - before) * 100) : null;
  return (
    <Block lifted>
      <Stat label="Hours" sub={planned ? `of ${planned}` : "this week"} value={round(week.hours)} level={planned ? week.hours / planned : undefined} />
      {week.efficiency !== null && (
        <Stat
          label="Efficiency"
          sub={change === null ? "time on finished tickets" : change === 0 ? "the same as last week" : `${Math.abs(change)}% ${change > 0 ? "up" : "down"}`}
          value={`${Math.round(week.efficiency * 100)}%`}
          level={week.efficiency}
        />
      )}
      <Stat
        label="Overtime"
        sub={longest.overtime > 0 ? `most on ${new Date(fromLocalDateKey(longest.day.date)).toLocaleDateString("en-GB", { weekday: "long" })}` : "none so far"}
        value={`${round(week.overtime)} h`}
      />
    </Block>
  );
}

interface WeeklyTabProps {
  reviews: Review[];
  days: WorkDay[];
  schedule: WorkSchedule | null;
  onOpen: (review: Review) => void;
}

export function WeeklyTab({ reviews, days, schedule, onOpen }: WeeklyTabProps) {
  const [latest, ...earlier] = reviews;
  const since = (day: WorkDay) => fromLocalDateKey(day.date);
  const thisWeek = days.filter((d) => since(d) >= weekStart());
  const lastWeek = days.filter((d) => since(d) >= weekStart(1) && since(d) < weekStart());
  const lines = latest
    ? [
        ...latest.highlights.map((text) => ({ text, kind: "Highlight", icon: Award })),
        ...latest.blockers.map((text) => ({ text, kind: "Blocker", icon: Clock })),
        ...latest.improvements.map((text) => ({ text, kind: "To improve", icon: TrendingUp })),
        ...(latest.notes ? [{ text: latest.notes, kind: "Note", icon: StickyNote }] : []),
      ]
    : [];

  // Two columns on desktop: the figures and older weeks, then this review and the chart. On phones the older weeks go last.
  return (
    <div className="flex flex-col lg:flex-row lg:items-start lg:gap-11 lg:[column-span:all]">
      <div className="min-w-0 flex-1 max-lg:contents">
        {thisWeek.length > 0 ? (
          <WeekStats days={thisWeek} last={lastWeek} schedule={schedule} />
        ) : (
          latest && (
            <Block lifted>
              {(Object.entries(latest.metrics) as [keyof ReviewMetrics, number][]).map(([key, value]) => (
                <Stat key={key} label={metricLabels[key]} value={value} level={value / 100} />
              ))}
            </Block>
          )
        )}
        {earlier.length > 0 && (
          <Block title="Earlier reviews" className="max-lg:order-1">
            {earlier.map((review) => (
              <ReviewRow key={review.id} review={review} onOpen={() => onOpen(review)} />
            ))}
          </Block>
        )}
      </div>
      <div className="min-w-0 flex-1 max-lg:contents">
        {latest && (
          <Block title={latest.createdAt >= weekStart() ? "This week's review" : "Last weekly review"}>
            {lines.length === 0 ? (
              <ReviewRow review={latest} onOpen={() => onOpen(latest)} />
            ) : (
              <div data-cy="review-card">
                {lines.map((line, i) => (
                  <Row
                    key={i}
                    icon={line.icon}
                    title={capitalizeFirst(line.text)}
                    sub={line.kind}
                    onOpen={() => onOpen(latest)}
                    openLabel={i === 0 ? `Edit Weekly review, ${reviewTitle(latest)}` : undefined}
                    openCy={i === 0 ? "review-edit-button" : undefined}
                  />
                ))}
              </div>
            )}
          </Block>
        )}
        {reviews.length > 1 && (
          <Block title="Score by week">
            <ScoreChart reviews={reviews.slice(0, 8).reverse()} />
          </Block>
        )}
      </div>
    </div>
  );
}
