import { editStaticParams } from "@/lib/static-params";
import EditSavingsGoalPage from "@/app/(app)/finance/savings/edit/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default function EditSavingsGoalModal() {
  return <EditSavingsGoalPage />;
}
