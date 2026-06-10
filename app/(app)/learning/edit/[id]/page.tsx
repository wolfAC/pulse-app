"use client";
import { LearningDialog } from "@/features/learning/components/learning-dialog";
import { Spinner } from "@/components/ui/spinner";
import { LearningItemInput } from "@/lib/validation/schemas/learning.schema";
import { learningRepo } from "@/repositories/learningRepo";
import { setLoading } from "@/store/slices/app";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { LearningItem } from "@/features/learning/types";

export default function EditLearningPage() {
  const router = useRouter();
  const params = useParams();
  const dispatch = useDispatch();
  const [open, setOpen] = useState(true);
  const [item, setItem] = useState<LearningItem | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadItem = async () => {
      const id = params.id as string;
      if (!id) return;

      try {
        const data = await learningRepo.getById(id);
        if (!data) {
          toast.error("Learning item not found");
          setOpen(false);
        } else {
          setItem(data);
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to load learning item");
      } finally {
        setIsLoading(false);
      }
    };

    loadItem();
  }, [params.id]);

  const handleSave = async (data: LearningItemInput) => {
    if (!item) return;
    try {
      dispatch(setLoading(true));
      await learningRepo.update(item.id, data);
      toast.success("Learning item updated successfully");
      setOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update learning item";
      toast.error(message);
    } finally {
      dispatch(setLoading(false));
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
