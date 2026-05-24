"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { ViewToggle } from "@/components/ui/view-toggle";
import { useAppContext } from "@/contexts/app-context";
import { usePerformance } from "@/hooks/usePerformance";
import { Review, ReviewPeriod } from "@/lib/types/performance";
import { performanceRepo } from "@/repositories/performanceRepo";
import { setLoading } from "@/store/slices/app";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { ReviewCard } from "./review-card";
type FilterType = "all" | ReviewPeriod;

export function PerformanceTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { isMobile, currentEmail, isLoading } = useAppContext();
  const { reviews: allReviews } = usePerformance({ userEmail: currentEmail });

  const reviews = useMemo(
    () => allReviews.filter((r) => r.userEmail === currentEmail),
    [allReviews, currentEmail],
  );
  const [filter, setFilter] = useState<FilterType>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const filteredReviews = useMemo(
    () =>
      reviews
        .filter((r) => filter === "all" || r.period === filter)
        .slice()
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
    [reviews, filter],
  );

  const handleEdit = (review: Review) => {
    dispatch(setLoading(true));
    router.push(`/performance/review/edit/${review.id}`);
  };

  const handleDelete = async (id: string) => {
    const numId = parseInt(id, 10);
    if (!isNaN(numId)) {
      await performanceRepo.deleteReview(String(numId));
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      {/* Sticky top section */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            title="Performance Reviews"
            description="Track and reflect on your work performance"
          />
          {isMobile === false && (
            <Button
              onClick={() => {
                dispatch(setLoading(true));
                router.push("/performance/review/add");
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

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-4">
          <NavTabs
            value={filter}
            onValueChange={setFilter}
            data-cy="performance-filter-tabs"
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

          {isMobile === false && (
            <ViewToggle value={viewMode} onValueChange={setViewMode} />
          )}
        </div>
      </div>

      {/* Scrollable cards */}
      <div className="flex-1 overflow-y-auto pb-24">
        {filteredReviews.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground mb-4">No reviews found</p>
              <Button
                variant="link"
                onClick={() => {
                  dispatch(setLoading(true));
                  router.push("/performance/review/add");
                }}
                disabled={isLoading}
              >
                {isLoading ? "Opening..." : "Create your first review"}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div
            className={
              viewMode === "grid"
                ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                : "flex flex-col gap-4"
            }
          >
            {filteredReviews.map((review) => (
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
      {/* FAB — mobile only */}
      {isMobile === true && (
        <Button
          onClick={() => {
            dispatch(setLoading(true));
            router.push("/performance/review/add");
          }}
          disabled={isLoading}
          size="icon"
          className="fixed bottom-24 right-4 size-12 rounded-full shadow-lg z-50"
          aria-label="Create review"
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
