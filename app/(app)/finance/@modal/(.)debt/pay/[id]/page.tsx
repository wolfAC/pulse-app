import { editStaticParams } from "@/lib/static-params";
import Page from "@/app/(app)/finance/debt/pay/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default Page;
