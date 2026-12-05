import { editStaticParams } from "@/lib/static-params";
import EditVitalPage from "@/app/(app)/health/vital/edit/[id]/page";
export function generateStaticParams() {
  return editStaticParams();
}

export default function EditVitalModal() { return <EditVitalPage />; }
