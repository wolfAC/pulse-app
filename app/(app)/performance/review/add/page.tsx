"use client";

import { useRouter, useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import { ReviewDialog } from "@/components/performance/review-dialog";
import { performanceRepo } from "@/repositories/performanceRepo";
import { setLoading } from "@/store/slices/app";
import type { Review } from "@/lib/types/performance";
import type { RootState } from "@/store/index";

export default function EditReviewModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const review = useSelector((state: RootState) =>
    state.performance.reviews.find((r) => r.id === id),
  );

  const handleSave = async (reviewData: Omit<Review, "id" | "overallScore">) => {
    if (!review) return;
    const overallScore = Math.round(
      (reviewData.metrics.productivity +
        reviewData.metrics.quality +
        reviewData.metrics.communication +
        reviewData.metrics.learning) /
        4,
    );
    const numId = typeof review.id === "number" ? review.id : parseInt(review.id, 10);
    if (!isNaN(numId)) {
      await performanceRepo.updateReview(numId, { ...reviewData, overallScore });
    }
    router.replace('/performance');
  };

  if (!review) return null;

  return (
    <ReviewDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace('/performance');
      }}
      review={review}
      onSave={handleSave}
    />
  );
}
