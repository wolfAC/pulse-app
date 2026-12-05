import { editStaticParams } from "@/lib/static-params";
import EditLearningPage from "../../../edit/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default function EditLearningModal() {
  return <EditLearningPage />;
}
