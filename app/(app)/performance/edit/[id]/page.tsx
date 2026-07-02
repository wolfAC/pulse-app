"use client";

import { ReviewDialog } from "@/features/performance/components/review-dialog";
import { Spinner } from "@/components/ui/spinner";
import { useReview } from "@/features/performance/hooks/usePerformance";
import type { Review } from "@/features/performance/types";
import { performanceRepo } from "@/repositories/performanceRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useAppContext } from "@/contexts/app-context";
import { useToast } from "@/hooks/use-toast";

export default function EditReviewPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { toast } = useToast();
  const id = useEditParam() ?? "";
  const { review, isLoading: isFetching } = useReview(id);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (
    reviewData: Omit<Review, "id" | "overallScore">,
  ) => {
    if (!review) return;
    const metricValues = Object.values(reviewData.metrics).filter((v): v is number => typeof v === "number");
    const overallScore = metricValues.length > 0 ? Math.round(metricValues.reduce((a, b) => a + b, 0) / metricValues.length) : 0;

    try {
      await performanceRepo.updateReview(review.id, {
        ...reviewData,
        overallScore,
      });
      toast({
        title: "Review Updated",
        description: "Your performance review has been updated.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not update your performance review.",
      });
      throw error;
    }
  };

  if (!review || isFetching) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background z-50">
        <Spinner className="size-8 text-primary" />
      </div>
    );
  }

  return (
    <ReviewDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.back();
      }}
      review={review}
      onSave={handleSave}
      currentEmail={currentEmail}
    />
  );
}
