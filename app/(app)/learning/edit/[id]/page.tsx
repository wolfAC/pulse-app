"use client";
import { LearningDialog } from "@/features/learning/components/learning-dialog";
import { Spinner } from "@/components/ui/spinner";
import { LearningItemInput } from "@/lib/validation/schemas/learning.schema";
import { learningRepo } from "@/repositories/learningRepo";
import { setLoading } from "@/store/slices/app";
import { useDispatch } from "react-redux";
import { toast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { LearningItem } from "@/features/learning/types";

export default function EditLearningPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const dispatch = useDispatch();
  const [open, setOpen] = useState(true);
  const [item, setItem] = useState<LearningItem | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  useEffect(() => {
    const loadItem = async () => {
      if (!id) return;

      try {
        const data = await learningRepo.getById(id);
        if (!data) {
          toast({ variant: "destructive", title: "Error", description: "Learning item not found" });
          setOpen(false);
        } else {
          setItem(data);
        }
      } catch (error) {
        console.error(error);
        toast({ variant: "destructive", title: "Error", description: "Failed to load learning item" });
      } finally {
        setIsLoading(false);
      }
    };

    loadItem();
  }, [id]);

  const handleSave = async (data: LearningItemInput) => {
    if (!item) return;
    try {
      await learningRepo.update(item.id, data);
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
