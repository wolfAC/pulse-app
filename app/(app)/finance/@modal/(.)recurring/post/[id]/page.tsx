import { editStaticParams } from "@/lib/static-params";
import Page from "@/app/(app)/finance/recurring/post/[id]/page";

export function generateStaticParams() {
  return editStaticParams();
}

export default Page;
