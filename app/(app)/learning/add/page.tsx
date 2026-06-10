"use client";
import { LearningDialog } from "@/features/learning/components/learning-dialog";
import { LearningItemInput } from "@/lib/validation/schemas/learning.schema";
import { learningRepo } from "@/repositories/learningRepo";
import { setLoading } from "@/store/slices/app";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AddLearningPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [open, setOpen] = useState(true);

  const handleSave = async (data: LearningItemInput) => {
    try {
      dispatch(setLoading(true));
      await learningRepo.add(data);
      toast.success("Learning item added successfully");
      setOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to add learning item";
      toast.error(message);
    } finally {
      dispatch(setLoading(false));
    }
  };

  return (
    <LearningDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.back();
      }}
      onSave={handleSave}
    />
  );
}
