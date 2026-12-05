"use client";
import { LearningDialog } from "@/features/learning/components/learning-dialog";
import { Spinner } from "@/components/ui/spinner";
import { LearningItemInput } from "@/lib/validation/schemas/learning.schema";
import { useLearningItem } from "@/features/learning/hooks/queries";
import { useUpdateLearningItem } from "@/features/learning/hooks/mutations";
import { toast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";

export default function EditLearningPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const [open, setOpen] = useState(true);
  const { item, isLoading, error } = useLearningItem(id || undefined);
  const updateItem = useUpdateLearningItem();

  useEffect(() => {
    if (isLoading) return;
    if (error) {
      console.error(error);
      toast({ variant: "destructive", title: "Error", description: "Failed to load learning item" });
    } else if (!item) {
      toast({ variant: "destructive", title: "Error", description: "Learning item not found" });
      setOpen(false);
    }
  }, [isLoading, item, error]);

  const handleSave = async (data: LearningItemInput) => {
    if (!item) return;
    try {
      await updateItem.mutateAsync({ id: item.id, changes: data });
      toast({ title: "Success", description: "Learning item updated successfully" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update learning item";
      toast({ variant: "destructive", title: "Error", description: message });
      throw error;
    }
  };

  if (isLoading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background z-50">
        <Spinner className="size-8 text-primary" />
      </div>
    );
  }

  return (
    <LearningDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.back();
      }}
      item={item}
      onSave={handleSave}
    />
  );
}
