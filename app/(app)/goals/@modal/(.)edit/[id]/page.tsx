import { editStaticParams } from "@/lib/static-params";
import EditGoalPage from "../../../edit/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default function EditGoalModal() {
  return <EditGoalPage />;
}
