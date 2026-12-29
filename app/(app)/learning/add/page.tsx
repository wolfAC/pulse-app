"use client";
import { useCloseRoute } from "@/hooks/use-close-route";
import { LearningDialog } from "@/features/learning/components/learning-dialog";
import { LearningItemInput } from "@/lib/validation/schemas/learning.schema";
import { useAddLearningItem } from "@/features/learning/hooks/mutations";
import { toast } from "@/hooks/use-toast";
import { useState } from "react";

export default function AddLearningPage() {
  const close = useCloseRoute();
  const [open, setOpen] = useState(true);
  const addItem = useAddLearningItem();

  const handleSave = async (data: LearningItemInput) => {
    try {
      await addItem.mutateAsync(data);
      toast({ title: "Success", description: "Learning item added successfully" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to add learning item";
      toast({ variant: "destructive", title: "Error", description: message });
      throw error;
    }
  };

  return (
    <LearningDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) close();
      }}
      onSave={handleSave}
    />
  );
}
