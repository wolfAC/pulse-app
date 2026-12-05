import { editStaticParams } from "@/lib/static-params";
import EditHabitPage from "@/app/(app)/habits/edit/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default function EditHabitModal() {
  return <EditHabitPage />;
}
