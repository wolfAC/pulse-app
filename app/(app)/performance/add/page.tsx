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
    const metricValues = Object.values(reviewData.metrics).filter((v): v is number => typeof v === "number");
    const overallScore = metricValues.length > 0 ? Math.round(metricValues.reduce((a, b) => a + b, 0) / metricValues.length) : 0;
    if (!currentEmail) return;
    try {
      const { isDuplicate } = await performanceRepo.createReview({
        ...reviewData,
        userEmail: currentEmail,
        overallScore,
      });
      if (isDuplicate) {
        toast({
          variant: "default",
          title: "Review Updated",
          description: "A review for this period and date already existed — it was updated with your changes.",
        });
      } else {
        toast({
          title: "Review Added",
          description: "Your performance review has been saved.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Save Failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not save your performance review.",
      });
      throw error;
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
