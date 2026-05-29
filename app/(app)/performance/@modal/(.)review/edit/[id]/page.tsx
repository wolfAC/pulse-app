"use client";

import { useRouter, useParams } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { ReviewDialog } from "@/features/performance/components/review-dialog";
import { performanceRepo } from "@/repositories/performanceRepo";
import { setLoading } from "@/store/slices/app";
import type { Review } from "@/features/performance/types";
import { useReview } from "@/features/performance/hooks/usePerformance";
import { useAppContext } from "@/contexts/app-context";

export default function EditReviewModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();
  const { currentEmail } = useAppContext();
  const { review, isLoading: isFetching } = useReview(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (
    reviewData: Omit<Review, "id" | "overallScore">,
  ) => {
    if (!review) return;
    const overallScore = Math.round(
      (reviewData.metrics.productivity +
        reviewData.metrics.quality +
        reviewData.metrics.communication +
        reviewData.metrics.learning) /
        4,
    );
    await performanceRepo.updateReview(review.id, {
      ...reviewData,
      overallScore,
    });
    router.back();
  };

  if (!review || isFetching) return null;

  return (
    <ReviewDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
      review={review}
      onSave={handleSave}
      currentEmail={currentEmail}
    />
  );
}
