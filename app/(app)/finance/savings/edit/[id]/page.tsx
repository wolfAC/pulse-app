import EditClient from "./edit-client";
import { editStaticParams } from "@/lib/static-params";

export function generateStaticParams() {
  return editStaticParams();
}

export default function Page() {
  return <EditClient />;
}
