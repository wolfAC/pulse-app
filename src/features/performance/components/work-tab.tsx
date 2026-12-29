import { Award, CalendarDays, TrendingUp } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Block, Row, Stat } from "@/components/ui/plate-parts";
import type { WorkDay } from "@/db/types";
import { fromLocalDateKey } from "@/utils/date-key";
import { formatReviewDate } from "../utils";
import { dayStats, type WorkSummary } from "../utils/work-history";

const PAGE = 30;
const hours = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("en-US")} h`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

function Notes({ title, items, icon, dataCy }: { title: string; items: string[]; icon: typeof Award; dataCy: string }) {
  return (
    <Block title={title} data-cy={dataCy}>
      {items.length === 0 ? <p className="py-3 text-muted-foreground">Nothing to show yet.</p> : items.map((item) => <Row key={item} icon={icon} title={item} />)}
    </Block>
  );
}

/** Everything the imported commits and tickets say. */
export function WorkTab({ days, summary }: { days: WorkDay[]; summary: WorkSummary }) {
  const [shown, setShown] = useState(PAGE);

  return (
    <>
      <Block lifted>
        <Stat
          data-cy="work-days"
          label="Days worked"
          sub={`${plural(summary.ticketsDone, "ticket")} done${summary.estimatedDays ? `, ${plural(summary.estimatedDays, "day")} estimated` : ""}`}
          value={summary.daysWorked}
        />
        <Stat
          data-cy="work-efficiency"
          label="Efficiency"
          sub={summary.efficiency === null ? "not enough data yet" : "time on finished tickets"}
          value={summary.efficiency === null ? "-" : `${Math.round(summary.efficiency * 100)}%`}
          level={summary.efficiency ?? undefined}
        />
        <Stat data-cy="work-overtime" label="Overtime" sub={`${plural(summary.daysOffWorked, "day")} off worked`} value={hours(summary.overtime)} />
      </Block>
      <Notes title="You are good at" items={summary.strengths} icon={Award} dataCy="work-strengths" />
      <Notes title="Where to improve" items={summary.improvements} icon={TrendingUp} dataCy="work-improvements" />
      <Block title="Days">
        {days.slice(0, shown).map((day) => {
          const stats = dayStats(day);
          return (
            <Row
              key={day.id}
              data-cy="work-day"
              icon={CalendarDays}
              title={formatReviewDate(fromLocalDateKey(day.date))}
              sub={
                <>
                  {`${plural(day.commits.length, "commit")}, ${plural(day.tickets.length, "ticket")}`}
                  {stats.efficiency !== null && `, ${Math.round(stats.efficiency * 100)}% efficient`}
                  {day.summary && <span className="mt-1 block wrap-break-word">{day.summary}</span>}
                </>
              }
              value={hours(stats.hours)}
              valueSub={stats.overtime > 0 ? `${hours(stats.overtime)} over` : stats.estimated ? "estimated" : undefined}
            />
          );
        })}
        {days.length > shown && (
          <Button variant="ghost" className="w-full" onClick={() => setShown(shown + PAGE)}>
            Show more
          </Button>
        )}
      </Block>
    </>
  );
}
