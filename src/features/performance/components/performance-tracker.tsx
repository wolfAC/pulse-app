"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { useMobileContext } from "@/contexts/mobile-context";
import { useEmptyStateVisible } from "@/hooks/useEmptyStateVisible";
import { usePerformance, useWorkDays } from "@/features/performance/hooks/queries";
import { Review, ReviewPeriod } from "@/features/performance/types";
import type { WorkSchedule } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { useDeleteReview, useImportWorkHistory } from "@/features/performance/hooks/mutations";
import { Award, Plus, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ReviewCard } from "./review-card";
import { PerformanceTrackerSkeleton } from "./performance-tracker-skeleton";
import { WorkImportDialog } from "./work-import-dialog";
import { WorkTab } from "./work-tab";
type FilterType = ReviewPeriod | "work";

export function PerformanceTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const { isMobile } = useMobileContext();
  // The empty state has its own add button, so skip the FAB while it shows.
  const hasEmptyState = useEmptyStateVisible();
  const currentEmail = useCurrentEmail();
  const isLoading = isNavigating;
  const { toast } = useToast();
  const { reviews, isLoading: reviewsLoading } = usePerformance({ userEmail: currentEmail });
  const deleteReview = useDeleteReview();

  const { days } = useWorkDays(currentEmail);
  const schedule = usePrefs((p) => p.workSchedule).data ?? null;
  const updatePrefs = useUpdatePrefs();
  const importWork = useImportWorkHistory();
  const [importOpen, setImportOpen] = useState(false);
  const [filter, setFilter] = useState<FilterType>("daily");

  if (reviewsLoading) return <PerformanceTrackerSkeleton />;

  const handleEdit = (review: Review) => {
    navigate(`/performance/edit/${review.id}`);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteReview.mutateAsync(id);
      toast({
        title: "Review Deleted",
        description: "The performance review has been removed.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Delete Failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not delete the performance review.",
      });
    }
  };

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

  const tabs = [
    ...(["daily", "weekly", "monthly"] as const).map((value) => ({
      value,
      label: `${value[0].toUpperCase()}${value.slice(1)} (${reviews.filter((r) => r.period === value).length})`,
    })),
    { value: "work" as const, label: "Work" },
  ];
  const hasData = reviews.length > 0 || days.length > 0;

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      {/* Sticky top section */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4 px-4 pt-4 pb-4 lg:px-6 lg:pt-6 lg:pb-6">
        <PageHeader
          title="Performance Tracker"
          description="Track and reflect on your work performance"
          className="mb-0"
        />
        <div className="flex items-center gap-3 min-w-0 lg:shrink-0">
          {hasData && (
          <div data-cy="performance-filter-tabs" className="min-w-0 flex-1 lg:flex-none">
            <NavTabs value={filter} onValueChange={setFilter} tabs={tabs} />
          </div>
          )}
          <Button
            variant="outline"
            className="ml-auto shrink-0 gap-2"
            onClick={() => setImportOpen(true)}
            data-cy="work-import-button"
            aria-label="Import work history"
          >
            <Upload className="size-4" aria-hidden="true" />
            <span className="max-sm:sr-only">Import</span>
          </Button>
          {isMobile === false && (
            <Button
              onClick={() => {
                navigate("/performance/add");
              }}
              disabled={isLoading}
              className="gap-2 min-w-35"
              data-cy="performance-add-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="size-4" aria-hidden="true" />
                  Add New
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-dock" : "pb-4"}`}
      >
        <TabbedCarousel
          value={filter}
          onValueChange={setFilter}
          swipeable={hasData}
          tabs={tabs}
        >
          <div className="size-full overflow-y-auto no-scrollbar">
            {reviews.filter((r) => r.period === "daily").length === 0 ? (
              <EmptyState
                icon={Award}
                centered
                title="No daily reviews"
                description="Start tracking your daily wins!"
                isLoading={isLoading}
                action={{
                  label: "Add Review",
                  onClick: () => {
                    navigate("/performance/add");
                  },
                }}
              />
            ) : (
              <div className="stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pb-4">
                {reviews
                  .filter((r) => r.period === "daily")
                  .map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  ))}
              </div>
            )}
          </div>
          <div className="size-full overflow-y-auto no-scrollbar">
            {reviews.filter((r) => r.period === "weekly").length === 0 ? (
              <EmptyState
                icon={Award}
                centered
                title="No weekly reviews"
                description="Review your week to stay on track."
                isLoading={isLoading}
                action={{
                  label: "Add Review",
                  onClick: () => {
                    navigate("/performance/add");
                  },
                }}
              />
            ) : (
              <div className="stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pb-4">
                {reviews
                  .filter((r) => r.period === "weekly")
                  .map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  ))}
              </div>
            )}
          </div>
          <div className="size-full overflow-y-auto no-scrollbar">
            {reviews.filter((r) => r.period === "monthly").length === 0 ? (
              <EmptyState
                icon={Award}
                centered
                title="No monthly reviews"
                description="Reflect on your month's achievements."
                isLoading={isLoading}
                action={{
                  label: "Add Review",
                  onClick: () => {
                    navigate("/performance/add");
                  },
                }}
              />
            ) : (
              <div className="stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pb-4">
                {reviews
                  .filter((r) => r.period === "monthly")
                  .map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  ))}
              </div>
            )}
          </div>
          <div className="size-full overflow-y-auto no-scrollbar">
            <WorkTab days={days} onImport={() => setImportOpen(true)} />
          </div>
        </TabbedCarousel>
      </div>
      {/* FAB — mobile only */}
      {isMobile === true && !hasEmptyState && filter !== "work" && (
        <Button
          onClick={() => {
            navigate("/performance/add");
          }}
          disabled={isLoading}
          size="icon"
          className="fixed fab-above-dock right-4 size-14 rounded-2xl shadow-float z-50 [&_svg]:size-6"
          aria-label="Create review"
          data-cy="performance-fab-button"
        >
          {isLoading ? (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus className="size-6" aria-hidden="true" />
          )}
        </Button>
      )}
      <WorkImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        schedule={schedule}
        isImporting={importWork.isPending}
        onCopy={handleCopyPrompt}
        onImport={handleImport}
      />
    </div>
  );
}
