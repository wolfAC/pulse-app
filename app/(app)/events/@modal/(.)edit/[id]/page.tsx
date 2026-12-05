import { editStaticParams } from "@/lib/static-params";
import EditEventPage from "@/app/(app)/events/edit/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default function EditEventModal() {
  return <EditEventPage />;
}
