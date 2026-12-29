"use client";

import { usePopOpen } from "@/hooks/use-pop";
import { PlateScreen, type Lead } from "@/components/layout/plate-screen";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Bars, Block } from "@/components/ui/plate-parts";
import { ScreenSkeleton } from "@/components/ui/screen-skeleton";
import { useImportWorkHistory } from "@/features/performance/hooks/mutations";
import { usePerformance, useWorkDays } from "@/features/performance/hooks/queries";
import type { Review, ReviewPeriod } from "@/features/performance/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import type { WorkSchedule } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { fromLocalDateKey } from "@/utils/date-key";
import { Award, Briefcase, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { summarizeWork, type WorkSummary } from "../utils/work-history";
import { ReviewRow } from "./review-row";
import { weekStart, WeeklyTab } from "./weekly-tab";
import { WorkImportDialog } from "./work-import-dialog";
import { WorkTab } from "./work-tab";

type Tab = ReviewPeriod | "work";

const TABS: { value: Tab; label: string; dataCy: string }[] = [
  { value: "weekly", label: "Weekly", dataCy: "performance-tab-weekly" },
  { value: "daily", label: "Daily", dataCy: "performance-tab-daily" },
  { value: "monthly", label: "Monthly", dataCy: "performance-tab-monthly" },
  { value: "work", label: "History", dataCy: "performance-tab-work" },
];
const EMPTY: Record<ReviewPeriod, { title: string; description: string }> = {
  weekly: { title: "No weekly reviews", description: "Review your week to stay on track." },
  daily: { title: "No daily reviews", description: "Start tracking your daily wins." },
  monthly: { title: "No monthly reviews", description: "Look back on your month." },
};

const monthName = (at: number) => new Date(at).toLocaleDateString("en-GB", { month: "long" });

/** The last score of a period, against the one before. */
function reviewLead(period: ReviewPeriod, [last, before]: Review[]): Lead {
  if (!last) return { value: "0", label: `${period} reviews so far` };
  const date = new Date(last.createdAt);
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  const when = {
    daily: date.toDateString() === new Date().toDateString() ? "today" : `on ${day}`,
    weekly: last.createdAt >= weekStart() ? "this week" : `week of ${day}`,
    monthly: `in ${monthName(last.createdAt)}`,
  }[period];
  const change = before ? Math.round(last.overallScore - before.overallScore) : 0;
  const than = before && { daily: "the day before", weekly: "the week before", monthly: monthName(before.createdAt) }[period];
  return {
    value: String(Math.round(last.overallScore)),
    label: `out of 100 ${when}`,
    note: than ? (change === 0 ? `The same as ${than}` : `${Math.abs(change)} ${change > 0 ? "more" : "less"} than ${than}`) : undefined,
    progress: last.overallScore / 100,
  };
}

function workLead(summary: WorkSummary, thisYear: boolean): Lead {
  return {
    value: `${(Math.round(summary.hours * 10) / 10).toLocaleString("en-US")} h`,
    label: thisYear ? "worked this year" : "worked so far",
    note: "From commits and tickets",
  };
}

export function PerformanceTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const currentEmail = useCurrentEmail();
  const { toast } = useToast();
  const { reviews, isLoading: reviewsLoading } = usePerformance({ userEmail: currentEmail });

  const { days } = useWorkDays(currentEmail);
  const schedule = usePrefs((p) => p.workSchedule).data ?? null;
  const updatePrefs = useUpdatePrefs();
  const importWork = useImportWorkHistory();
  const [importOpen, setImportOpen] = usePopOpen("import");
  const [filter, setFilter] = useState<Tab>("weekly");

  if (reviewsLoading) return <ScreenSkeleton />;

  const open = (review: Review) => navigate(`/performance/edit/${review.id}`);

  const handleCopyPrompt = async (prompt: string, next: WorkSchedule) => {
    try {
      await navigator.clipboard.writeText(prompt);
      await updatePrefs.mutateAsync({ workSchedule: next });
      toast({ title: "Prompt Copied", description: "Paste it into your coding agent." });
    } catch {
      toast({
        variant: "destructive",
        title: "Copy Failed",
        description: "Select the prompt text and copy it by hand.",
      });
    }
  };

  const handleImport = async (file: File, next: WorkSchedule) => {
    if (!currentEmail) return;
    try {
      await updatePrefs.mutateAsync({ workSchedule: next });
      const { saved, skipped } = await importWork.mutateAsync({ file, userEmail: currentEmail, schedule: next });
      setImportOpen(false);
      setFilter("work");
      toast({
        title: "Work History Imported",
        description: `${saved} ${saved === 1 ? "day" : "days"} saved.${
          skipped.length ? ` Skipped unreadable lines: ${skipped.slice(0, 10).join(", ")}.` : ""
        }`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Import Failed",
        description: error instanceof Error ? error.message : "Could not import the file.",
      });
    }
  };

  const list = filter === "work" ? [] : reviews.filter((r) => r.period === filter);
  const summary = summarizeWork(days);
  const thisYear = days.every((d) => new Date(fromLocalDateKey(d.date)).getFullYear() === new Date().getFullYear());
  const add = { label: "Add review", onClick: () => navigate("/performance/add"), disabled: isNavigating, dataCy: "performance" };
  const empty = filter === "work" ? days.length === 0 : list.length === 0 && !(filter === "weekly" && days.some((d) => fromLocalDateKey(d.date) >= weekStart()));

  return (
    <PlateScreen
      lead={filter === "work" ? workLead(summary, thisYear) : reviewLead(filter, list)}
      tabs={TABS}
      value={filter}
      onValueChange={setFilter}
      add={add}
      tools={
        <Button variant="ghost" size="icon" onClick={() => setImportOpen(true)} data-cy="work-import-button" aria-label="Import work history">
          <Upload aria-hidden="true" />
        </Button>
      }
    >
      {empty ? (
        filter === "work" ? (
          <EmptyState icon={Briefcase} title="No work history" description="Import your commits and tickets to see hours and overtime." action={{ label: "Import", onClick: () => setImportOpen(true) }} />
        ) : (
          <EmptyState icon={Award} {...EMPTY[filter]} isLoading={isNavigating} action={{ label: "Add review", onClick: add.onClick }} />
        )
      ) : filter === "work" ? (
        <WorkTab days={days} summary={summary} />
      ) : filter === "weekly" ? (
        <WeeklyTab reviews={list} days={days} schedule={schedule} onOpen={open} />
      ) : (
        <>
          {filter === "monthly" && (
            <Block title="Score by month">
              <Bars
                label="Score by month"
                data={list.slice(0, 6).reverse().map((r) => ({ label: monthName(r.createdAt).slice(0, 3), value: Math.round(r.overallScore), now: r === list[0] }))}
              />
            </Block>
          )}
          <Block title={filter === "monthly" ? "Monthly reviews" : undefined} lifted={filter === "daily"}>
            {list.map((review) => (
              <ReviewRow key={review.id} review={review} onOpen={() => open(review)} />
            ))}
          </Block>
        </>
      )}
      <WorkImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        schedule={schedule}
        isImporting={importWork.isPending}
        onCopy={handleCopyPrompt}
        onImport={handleImport}
      />
    </PlateScreen>
  );
}
