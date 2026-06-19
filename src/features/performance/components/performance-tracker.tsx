"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { ViewToggle } from "@/components/ui/view-toggle";
import { useMobileContext } from "@/contexts/mobile-context";
import { usePerformance } from "@/features/performance/hooks/usePerformance";
import { Review, ReviewPeriod } from "@/features/performance/types";
import { useAppLoading } from "@/hooks/use-app-loading";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { performanceRepo } from "@/repositories/performanceRepo";
import { setLoading } from "@/store/slices/app";
import { Award, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { ReviewCard } from "./review-card";
import { PerformanceTrackerSkeleton } from "./performance-tracker-skeleton";
type FilterType = "all" | ReviewPeriod;

export function PerformanceTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { isMobile } = useMobileContext();
  const currentEmail = useCurrentEmail();
  const isLoading = useAppLoading();
  const { toast } = useToast();
  const { reviews, isLoading: reviewsLoading } = usePerformance({ userEmail: currentEmail });

  const [filter, setFilter] = useState<FilterType>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  if (reviewsLoading) return <PerformanceTrackerSkeleton />;

  const handleEdit = (review: Review) => {
    dispatch(setLoading(true));
    router.push(`/performance/edit/${review.id}`);
  };

  const handleDelete = async (id: string) => {
    try {
      await performanceRepo.deleteReview(id);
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

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      {/* Sticky top section */}
      <div className="flex flex-col">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            title="Performance Tracker"
            description="Track and reflect on your work performance"
          />
          {isMobile === false && (
            <Button
              onClick={() => {
                dispatch(setLoading(true));
                router.push("/performance/add");
              }}
              disabled={isLoading}
              className="gap-2"
              data-cy="performance-add-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add Review
                </>
              )}
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-4 p-4 lg:p-6 sm:flex-row sm:items-center sm:justify-between">
          <div data-cy="performance-filter-tabs">
            <NavTabs
              value={filter}
              onValueChange={setFilter}
              tabs={[
                { value: "all", label: `All (${reviews.length})` },
                {
                  value: "daily",
                  label: `Daily (${reviews.filter((r) => r.period === "daily").length})`,
                },
                {
                  value: "weekly",
                  label: `Weekly (${reviews.filter((r) => r.period === "weekly").length})`,
                },
                {
                  value: "monthly",
                  label: `Monthly (${reviews.filter((r) => r.period === "monthly").length})`,
                },
              ]}
            />
          </div>

          {isMobile === false && (
            <ViewToggle value={viewMode} onValueChange={setViewMode} />
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-24" : "pb-4"}`}
      >
        <TabbedCarousel
          value={filter}
          onValueChange={setFilter}
          tabs={[
            { value: "all", label: `All (${reviews.length})` },
            {
              value: "daily",
              label: `Daily (${reviews.filter((r) => r.period === "daily").length})`,
            },
            {
              value: "weekly",
              label: `Weekly (${reviews.filter((r) => r.period === "weekly").length})`,
            },
            {
              value: "monthly",
              label: `Monthly (${reviews.filter((r) => r.period === "monthly").length})`,
            },
          ]}
        >
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            {reviews.filter((r) => filter === "all" || r.period === filter)
              .length === 0 ? (
              <div className="pb-4">
                <EmptyState
                  icon={Award}
                  title="No reviews found"
                  description="Create your first review to start tracking your performance and growth."
                  isLoading={isLoading}
                  action={{
                    label: "Add Review",
                    onClick: () => {
                      dispatch(setLoading(true));
                      router.push("/performance/add");
                    },
                  }}
                />
              </div>
            ) : (
              <div
                className={cn(
                  viewMode === "grid"
                    ? "stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    : "stagger-grid flex flex-col gap-4",
                  "pb-4",
                )}
              >
                {reviews
                  .filter((r) => filter === "all" || r.period === filter)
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
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            {reviews.filter((r) => r.period === "daily").length === 0 ? (
              <div className="pb-4">
                <EmptyState
                  icon={Award}
                  title="No daily reviews"
                  description="Start tracking your daily wins!"
                  isLoading={isLoading}
                  action={{
                    label: "Add Review",
                    onClick: () => {
                      dispatch(setLoading(true));
                      router.push("/performance/add");
                    },
                  }}
                />
              </div>
            ) : (
              <div
                className={cn(
                  viewMode === "grid"
                    ? "stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    : "stagger-grid flex flex-col gap-4",
                  "pb-4",
                )}
              >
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
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            {reviews.filter((r) => r.period === "weekly").length === 0 ? (
              <div className="pb-4">
                <EmptyState
                  icon={Award}
                  title="No weekly reviews"
                  description="Review your week to stay on track."
                  isLoading={isLoading}
                  action={{
                    label: "Add Review",
                    onClick: () => {
                      dispatch(setLoading(true));
                      router.push("/performance/add");
                    },
                  }}
                />
              </div>
            ) : (
              <div
                className={cn(
                  viewMode === "grid"
                    ? "stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    : "stagger-grid flex flex-col gap-4",
                  "pb-4",
                )}
              >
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
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            {reviews.filter((r) => r.period === "monthly").length === 0 ? (
              <div className="pb-4">
                <EmptyState
                  icon={Award}
                  title="No monthly reviews"
                  description="Reflect on your month's achievements."
                  action={{
                    label: "Add Review",
                    onClick: () => {
                      dispatch(setLoading(true));
                      router.push("/performance/add");
                    },
                  }}
                />
              </div>
            ) : (
              <div
                className={cn(
                  viewMode === "grid"
                    ? "stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    : "stagger-grid flex flex-col gap-4",
                  "pb-4",
                )}
              >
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
        </TabbedCarousel>
      </div>
      {/* FAB — mobile only */}
      {isMobile === true && (
        <Button
          onClick={() => {
            dispatch(setLoading(true));
            router.push("/performance/add");
          }}
          disabled={isLoading}
          size="icon"
          className="fixed bottom-24 right-4 size-12 rounded-full shadow-lg z-50"
          aria-label="Create review"
          data-cy="performance-fab-button"
        >
          {isLoading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus className="size-6" />
          )}
        </Button>
      )}
    </div>
  );
}
