"use client";
import { useCloseRoute } from "@/hooks/use-close-route";
import { LearningDialog } from "@/features/learning/components/learning-dialog";
import { Spinner } from "@/components/ui/spinner";
import { LearningItemInput } from "@/lib/validation/schemas/learning.schema";
import { useLearningItem } from "@/features/learning/hooks/queries";
import { useDeleteLearningItem, useUpdateLearningItem } from "@/features/learning/hooks/mutations";
import { toast } from "@/hooks/use-toast";
import { useState, useEffect, useRef } from "react";
import { useEditParam } from "@/hooks/useEditParam";

export default function EditLearningPage() {
  const close = useCloseRoute();
  const id = useEditParam() ?? "";
  const [open, setOpen] = useState(true);
  const { item, isLoading, error } = useLearningItem(id || undefined);
  const updateItem = useUpdateLearningItem();
  const deleteItem = useDeleteLearningItem();
  // An item deleted here is gone on purpose: no "not found" for it.
  const deleted = useRef(false);

  useEffect(() => {
    if (isLoading || deleted.current) return;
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

  const handleDelete = async () => {
    if (!item) return;
    deleted.current = true;
    try {
      await deleteItem.mutateAsync(item.id);
      toast({ title: "Learning item deleted", description: "The learning item has been removed." });
      close();
    } catch (error) {
      deleted.current = false;
      toast({
        variant: "destructive",
        title: "Failed to delete item",
        description: error instanceof Error ? error.message : "Could not delete the learning item.",
      });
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
        if (!isOpen) close();
      }}
      item={item}
      onSave={handleSave}
      onDelete={handleDelete}
    />
  );
}
