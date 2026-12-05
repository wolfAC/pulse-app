import { editStaticParams } from "@/lib/static-params";
import EditReviewPage from "@/app/(app)/performance/edit/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default function EditReviewModal() {
  return <EditReviewPage />;
}
