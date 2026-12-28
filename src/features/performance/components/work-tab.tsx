"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { WorkDay } from "@/db/types";
import { fromLocalDateKey } from "@/utils/date-key";
import { Briefcase } from "lucide-react";
import { useState } from "react";
import { formatReviewDate } from "../utils";
import { dayStats, summarizeWork } from "../utils/work-history";

const PAGE = 30;
const hours = (n: number) => `${Math.round(n * 10) / 10} h`;
const percent = (n: number | null) => (n === null ? "Not enough data" : `${Math.round(n * 100)}%`);

function Stat({ label, value, hint, dataCy }: { label: string; value: string; hint?: string; dataCy: string }) {
  return (
    <Card>
      <CardContent data-cy={dataCy}>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold tracking-tight">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function Notes({ title, items, dataCy }: { title: string; items: string[]; dataCy: string }) {
  return (
    <Card>
      <CardContent data-cy={dataCy}>
        <h3 className="font-semibold">{title}</h3>
        {items.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nothing to show yet.</p>
        ) : (
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function WorkTab({ days, onImport }: { days: WorkDay[]; onImport: () => void }) {
  const [shown, setShown] = useState(PAGE);

  if (days.length === 0) {
    return (
      <EmptyState
        icon={Briefcase}
        centered
        title="No work history"
        description="Import your commits and tickets to see hours and overtime."
        action={{ label: "Import", onClick: onImport }}
      />
    );
  }

  const summary = summarizeWork(days);

  return (
    <div className="space-y-4 pb-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          dataCy="work-hours-total"
          label="Hours worked"
          value={hours(summary.hours)}
          hint={summary.estimatedDays ? `${summary.estimatedDays} of ${summary.daysWorked} days estimated` : "From logged time"}
        />
        <Stat
          dataCy="work-overtime"
          label="Overtime"
          value={hours(summary.overtime)}
          hint={`${summary.daysOffWorked} ${summary.daysOffWorked === 1 ? "day" : "days"} off worked`}
        />
        <Stat dataCy="work-efficiency" label="Efficiency" value={percent(summary.efficiency)} hint="Time on finished tickets" />
        <Stat dataCy="work-days" label="Days worked" value={String(summary.daysWorked)} hint={`${summary.ticketsDone} tickets done`} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Notes dataCy="work-strengths" title="You are good at" items={summary.strengths} />
        <Notes dataCy="work-improvements" title="Where to improve" items={summary.improvements} />
      </div>

      <div className="space-y-2">
        {days.slice(0, shown).map((day) => {
          const stats = dayStats(day);
          return (
            <Card key={day.id}>
              <CardContent data-cy="work-day">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{formatReviewDate(fromLocalDateKey(day.date))}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary">
                      {hours(stats.hours)}
                      {stats.estimated ? " estimated" : ""}
                    </Badge>
                    {stats.overtime > 0 && <Badge>{hours(stats.overtime)} overtime</Badge>}
                    {stats.efficiency !== null && <Badge variant="outline">{percent(stats.efficiency)} efficient</Badge>}
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {day.commits.length} commits, {day.tickets.length} tickets
                </p>
                {day.summary && <p className="mt-2 text-sm wrap-break-word">{day.summary}</p>}
              </CardContent>
            </Card>
          );
        })}
        {days.length > shown && (
          <Button variant="outline" className="w-full" onClick={() => setShown(shown + PAGE)}>
            Show more
          </Button>
        )}
      </div>
    </div>
  );
}
