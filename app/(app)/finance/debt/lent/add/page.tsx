"use client";

import { DebtAddRoute } from "@/features/finance/components/routes/debt-routes";

export default function Page() {
  return <DebtAddRoute direction="owed_to_me" />;
}
