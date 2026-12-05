import { editStaticParams } from "@/lib/static-params";
import EditMedicinePage from "@/app/(app)/health/medicine/edit/[id]/page";
export function generateStaticParams() {
  return editStaticParams();
}

export default function EditMedicineModal() { return <EditMedicinePage />; }
