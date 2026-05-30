"use client";

import { ReviewDialog } from "@/features/performance/components/review-dialog";
import { useReview } from "@/features/performance/hooks/usePerformance";
import type { Review } from "@/features/performance/types";
import { performanceRepo } from "@/repositories/performanceRepo";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useAppContext } from "@/contexts/app-context";

export default function EditReviewPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { id } = useParams<{ id: string }>();
  const { review, isLoading: isFetching } = useReview(id);
  const [open, setOpen] = useState(true);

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
    setOpen(false);
    router.back();
  };

  if (!review || isFetching) return null;

  return (
    <ReviewDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.replace("/performance");
      }}
      review={review}
      onSave={handleSave}
      currentEmail={currentEmail}
    />
  );
}
