import { editStaticParams } from "@/lib/static-params";
import Page from "@/app/(app)/finance/recurring/edit/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default Page;
