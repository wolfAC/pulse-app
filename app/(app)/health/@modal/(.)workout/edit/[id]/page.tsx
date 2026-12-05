import { editStaticParams } from "@/lib/static-params";
import EditWorkoutPage from "@/app/(app)/health/workout/edit/[id]/page";
export function generateStaticParams() {
  return editStaticParams();
}

export default function EditWorkoutModal() { return <EditWorkoutPage />; }
