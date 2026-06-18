"use client";

import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect, useState } from "react";
import { ReviewDialog } from "@/features/performance/components/review-dialog";
import { performanceRepo } from "@/repositories/performanceRepo";
import { setLoading } from "@/store/slices/app";
import type { Review } from "@/features/performance/types";
import { useAppContext } from "@/contexts/app-context";
import { useToast } from "@/hooks/use-toast";

export default function AddReviewPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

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
    const { isDuplicate } = await performanceRepo.createReview({
      ...reviewData,
      userEmail: currentEmail,
      overallScore,
    });
    if (isDuplicate) {
      toast({
        variant: "default",
        title: "Duplicate Record",
        description: "A review for this period and date already exists.",
      });
    }
  };

  return (
    <ReviewDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.back();
      }}
      review={null}
      onSave={handleSave}
      currentEmail={currentEmail}
    />
  );
}
