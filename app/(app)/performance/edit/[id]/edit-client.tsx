"use client";

import { useCloseRoute } from "@/hooks/use-close-route";
import { ReviewDialog } from "@/features/performance/components/review-dialog";
import { Spinner } from "@/components/ui/spinner";
import { useReview } from "@/features/performance/hooks/queries";
import type { Review } from "@/features/performance/types";
import { useDeleteReview, useUpdateReview } from "@/features/performance/hooks/mutations";
import { useEditParam } from "@/hooks/useEditParam";
import { useState } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";

export default function EditReviewPage() {
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const updateReview = useUpdateReview();
  const deleteReview = useDeleteReview();
  const { toast } = useToast();
  const id = useEditParam() ?? "";
  const { review, isLoading: isFetching } = useReview(id);
  const [open, setOpen] = useState(true);

  const handleSave = async (
    reviewData: Omit<Review, "id" | "overallScore">,
  ) => {
    if (!review) return;
    const metricValues = Object.values(reviewData.metrics).filter((v): v is number => typeof v === "number");
    const overallScore = metricValues.length > 0 ? Math.round(metricValues.reduce((a, b) => a + b, 0) / metricValues.length) : 0;

    try {
      await updateReview.mutateAsync({
        id: review.id,
        updates: { ...reviewData, overallScore },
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

  const handleDelete = async ({ id }: Review) => {
    try {
      await deleteReview.mutateAsync(id);
      toast({ title: "Review Deleted", description: "The performance review has been removed." });
      close();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Delete Failed",
        description: error instanceof Error ? error.message : "Could not delete the performance review.",
      });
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
        if (!isOpen) close();
      }}
      review={review}
      onSave={handleSave}
      onDelete={handleDelete}
      currentEmail={currentEmail}
    />
  );
}
