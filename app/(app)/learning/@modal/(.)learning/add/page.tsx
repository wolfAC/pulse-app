"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { LearningDialog } from "@/features/learning/components/learning-dialog";
import { learningRepo } from "@/repositories/learningRepo";
import { setLoading } from "@/store/slices/app";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { LearningItemInput } from "@/lib/validation/schemas/learning.schema";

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
      router.back();
    } catch (error: any) {
      toast.error(error.message || "Failed to add learning item");
    } finally {
      dispatch(setLoading(false));
    }
  };

  return (
    <LearningDialog
      open={open}
      onOpenChange={setOpen}
      onSave={handleSave}
    />
  );
}
