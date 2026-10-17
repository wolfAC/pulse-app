"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ReviewDialog } from "@/features/performance/components/review-dialog";
import { useCreateReview } from "@/features/performance/hooks/mutations";
import type { Review } from "@/features/performance/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";

export default function AddReviewPage() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const createReview = useCreateReview();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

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
    try {
      const { isDuplicate } = await createReview.mutateAsync({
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
