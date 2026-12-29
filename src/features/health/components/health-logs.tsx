"use client";

import { Activity, ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { DateFilter } from "@/components/ui/date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { Bars, Block, Row, Stat } from "@/components/ui/plate-parts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { goalFor, metricTypes } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/queries";
import { formatDay, formatValue, getMetricHistory, monthKey, weekStart, weightChange } from "@/features/health/utils";
import { capitalizeFirst } from "@/lib/utils";

import { MedicineRows } from "./medicines-section";

const PER_PAGE = 10;
const FIGURES = [
  { type: "steps", label: "Steps" },
  { type: "water", label: "Water" },
  { type: "weight", label: "Weight" },
  { type: "heart_rate", label: "Heart rate" },
  { type: "calories", label: "Calories" },
];

export function HealthLogs({ userEmail }: { userEmail?: string }) {
  const router = useRouter();
  const { entries, workouts, medicines } = useHealth({ userEmail });
  const [type, setType] = useState("all");
  const [month, setMonth] = useState(() => monthKey(Date.now()));
  const [page, setPage] = useState(1);

  const add = () => router.push("/health/vital/add");
  const filtered = entries
    .filter((e) => monthKey(e.createdAt) === month && (type === "all" || e.type === type))
    .sort((a, b) => b.createdAt - a.createdAt);
  const pages = Math.ceil(filtered.length / PER_PAGE);
  const current = Math.min(page, Math.max(1, pages));
  const days = new Set(filtered.map((e) => formatDay(e.createdAt))).size;
  const types = new Set(filtered.map((e) => e.type)).size;

  const sleep = getMetricHistory(entries, "sleep");
  const figures = FIGURES.flatMap((f) => {
    const latest = entries.filter((e) => e.type === f.type).sort((a, b) => b.createdAt - a.createdAt)[0];
    if (!latest) return [];
    const goal = goalFor(f.type, latest.unit);
    // Steps and calories are named by their label; the rest say what they are counted in.
    const unit = f.type === "steps" || f.type === "calories" ? "" : ` ${latest.unit}`;
    const day = formatDay(latest.createdAt);
    const hint = f.type === "weight" ? weightChange(entries) : goal ? `of ${goal.toLocaleString()}${unit}` : undefined;
    return [{
      ...f,
      // Long units stand under the name, so the figure stays short.
      value: `${formatValue(latest)}${unit.length > 4 ? "" : unit}`,
      sub: [hint ?? (unit.length > 4 ? latest.unit : undefined), day === "Today" ? undefined : day.toLowerCase()].filter(Boolean).join(", ") || "today",
      level: goal ? latest.value / goal : undefined,
    }];
  });
  const weekWorkouts = workouts.filter((w) => w.createdAt >= weekStart(Date.now())).length;

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-11">
      <div className="contents lg:block lg:empty:hidden">
        {sleep.values.some((v) => v !== null) && (
          <Block title="Sleep" className="order-1">
            <Bars label="Hours of sleep, last 7 days" format={(n) => String(Math.round(n * 10) / 10)} data={sleep.values.map((v, i) => ({ label: sleep.labels[i], value: v ?? 0, now: i === 6 }))} />
          </Block>
        )}
        {medicines.length > 0 && (
          <Block title="Medicines today" className="order-3">
            <MedicineRows userEmail={userEmail} />
          </Block>
        )}
      </div>

      <div className="contents lg:block">
        {(figures.length > 0 || weekWorkouts > 0) && (
          <Block className="order-2 lg:pt-0">
            {figures.map((f) => <Stat key={f.type} label={f.label} sub={f.sub} value={f.value} level={f.level} />)}
            {weekWorkouts > 0 && <Stat label="Workouts" sub="this week" value={weekWorkouts} />}
          </Block>
        )}

        {entries.length === 0 ? (
          <div className="order-4">
            <EmptyState icon={Activity} title="No health data" description="Log a value to start tracking." action={{ label: "Add value", onClick: add }} />
          </div>
        ) : (
          <Block title="Log" className="order-4">
            <div className="flex gap-2">
              <div className="w-52 shrink-0">
                <DateFilter value={month} onChange={(v) => { setMonth(v); setPage(1); }} variant="month" dataCy="health-logs-month-filter" fitContent />
              </div>
              <Select value={type} onValueChange={(v) => { setType(v); setPage(1); }}>
                <SelectTrigger aria-label="Filter by log type" data-active={type !== "all"} className="h-11! min-w-0 flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  {metricTypes.map((m) => <SelectItem key={m.type} value={m.type}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {filtered.length === 0 ? (
              <p className="py-6 text-muted-foreground">No entries found. Change the filters or add a value.</p>
            ) : (
              <p className="pt-2 text-[0.9375rem] text-muted-foreground" data-cy="summary-strip">
                {filtered.length} {filtered.length === 1 ? "entry" : "entries"}, {types} {types === 1 ? "type" : "types"}, {days} {days === 1 ? "day" : "days"}
              </p>
            )}
            {filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE).map((entry) => {
              const config = metricTypes.find((m) => m.type === entry.type);
              const label = config?.label ?? entry.type;
              return (
                <Row
                  key={entry.id}
                  icon={config?.icon}
                  title={label}
                  sub={[formatDay(entry.createdAt), entry.notes && capitalizeFirst(entry.notes)].filter(Boolean).join(", ")}
                  value={formatValue(entry)}
                  valueSub={entry.unit}
                  onOpen={() => router.push(`/health/vital/edit/${entry.id}`)}
                  openLabel={`Edit ${label}`}
                  openCy="vital-edit-button"
                />
              );
            })}
            {pages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-[0.9375rem] text-muted-foreground tabular-nums">
                  {(current - 1) * PER_PAGE + 1}–{Math.min(current * PER_PAGE, filtered.length)} of {filtered.length}
                </span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" aria-label="Previous page of health logs" disabled={current === 1} onClick={() => setPage(current - 1)}>
                    <ChevronLeft aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Next page of health logs" disabled={current === pages} onClick={() => setPage(current + 1)}>
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </Block>
        )}
      </div>
    </div>
  );
}
