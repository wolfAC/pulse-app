import { editStaticParams } from "@/lib/static-params";
import Page from "@/app/(app)/finance/transaction/split/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default Page;
