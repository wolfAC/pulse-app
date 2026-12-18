import { editStaticParams } from "@/lib/static-params";
import Page from "@/app/(app)/finance/loan/schedule/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default Page;
