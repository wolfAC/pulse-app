"use client";

import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import { ReviewDialog } from "@/features/performance/components/review-dialog";
import { performanceRepo } from "@/repositories/performanceRepo";
import { setLoading } from "@/store/slices/app";
import type { Review } from "@/features/performance/types/performance";
import type { RootState } from "@/store/index";

export default function AddReviewModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (reviewData: Omit<Review, "id" | "overallScore">) => {
    if (!currentEmail) return;
    const overallScore = Math.round(
      (reviewData.metrics.productivity +
        reviewData.metrics.quality +
        reviewData.metrics.communication +
        reviewData.metrics.learning) /
        4,
    );
    await performanceRepo.createReview({
      ...reviewData,
      userEmail: currentEmail,
      overallScore,
    });
    router.back();
  };

  return (
    <ReviewDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
      review={null}
      onSave={handleSave}
    />
  );
}
