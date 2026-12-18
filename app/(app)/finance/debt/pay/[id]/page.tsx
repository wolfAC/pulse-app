import { editStaticParams } from "@/lib/static-params";
import Client from "./client";

export function generateStaticParams() {
  return editStaticParams();
}

export default function Page() {
  return <Client />;
}
