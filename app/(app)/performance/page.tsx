"use client";
import { PerformanceTracker } from "@/features/performance/components/performance-tracker";
import { useOpenFromSearch } from '@/hooks/useOpenFromSearch'
import { MODULE_MODAL_PATH } from '@/lib/search/routeMap'

export default function Page() {
  useOpenFromSearch(MODULE_MODAL_PATH.review)
  return <PerformanceTracker />;
}
