import { editStaticParams } from "@/lib/static-params";
import EditTransactionPage from "@/app/(app)/finance/transaction/edit/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default function EditTransactionModal() {
  return <EditTransactionPage />;
}
