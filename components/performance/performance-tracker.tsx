"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ViewToggle } from "@/components/ui/view-toggle";
import { useIsMobile } from "@/hooks/use-mobile";
import { Review, ReviewPeriod } from "@/lib/types/performance";
import { RootState } from "@/store";
import { deleteReview } from "@/store/slices/performance";
import { setLoading } from "@/store/slices/app";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { NavTabs } from "@/components/ui/nav-tabs";
import { ReviewCard } from "./review-card";

type FilterType = "all" | ReviewPeriod;

export function PerformanceTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const isMobile = useIsMobile();
  const isLoading = useSelector((state: RootState) => state.app.loading);

  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );
  const allReviews = useSelector(
    (state: RootState) => state.performance.reviews ?? [],
  );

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
        .sort((a, b) => b.createdAt - a.createdAt),
    [reviews, filter],
  );

  const handleEdit = (review: Review) => {
    dispatch(setLoading(true));
    router.push(`/performance/review/edit/${review.id}`);
  };

  const handleDelete = (id: string) => {
    dispatch(deleteReview(id));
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
          {!isMobile && (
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

          {!isMobile && (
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
      {isMobile && (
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
