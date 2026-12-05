import { editStaticParams } from "@/lib/static-params";
import EditBudgetPage from "@/app/(app)/finance/budget/edit/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default function EditBudgetModal() {
  return <EditBudgetPage />;
}
