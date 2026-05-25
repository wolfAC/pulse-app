"use client";

import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import { performanceRepo } from "@/repositories/performanceRepo";
import { setLoading } from "@/store/slices/app";
import type { Review } from "@/features/performance/types/performance";
import type { RootState } from "@/store/index";
import { ReviewDialog } from "@/src/features/performance/components/review-dialog";

export default function AddReviewModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (
    reviewData: Omit<Review, "id" | "overallScore">,
  ) => {
    const overallScore = Math.round(
      (reviewData.metrics.productivity +
        reviewData.metrics.quality +
        reviewData.metrics.communication +
        reviewData.metrics.learning) /
        4,
    );
    if (!currentEmail) return;
    await performanceRepo.createReview({
      ...reviewData,
      userEmail: currentEmail,
      overallScore,
    });
    router.replace("/performance");
  };

  return (
    <ReviewDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace("/performance");
      }}
      review={null}
      onSave={handleSave}
    />
  );
}
