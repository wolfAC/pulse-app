import { LearningDialog } from "@/features/learning/components/learning-dialog";
import { LearningItemInput } from "@/lib/validation/schemas/learning.schema";
import { learningRepo } from "@/repositories/learningRepo";
import { setLoading } from "@/store/slices/app";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Page() {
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
