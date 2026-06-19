"use client";
import { LearningDialog } from "@/features/learning/components/learning-dialog";
import { LearningItemInput } from "@/lib/validation/schemas/learning.schema";
import { learningRepo } from "@/repositories/learningRepo";
import { setLoading } from "@/store/slices/app";
import { useDispatch } from "react-redux";
import { toast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function AddLearningPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: LearningItemInput) => {
    try {
      await learningRepo.add(data);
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
        if (!isOpen) router.back();
      }}
      onSave={handleSave}
    />
  );
}
