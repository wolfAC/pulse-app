"use client";
import { FinanceTracker } from "@/features/finance/components/finance-tracker";
import { useOpenFromSearch } from '@/hooks/useOpenFromSearch'
import { MODULE_MODAL_PATH } from '@/lib/search/routeMap'

export default function Page() {
  useOpenFromSearch(MODULE_MODAL_PATH.transaction)
  return <FinanceTracker />;
}
