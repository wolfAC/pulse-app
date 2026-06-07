"use client";
import { HealthTracker } from "@/features/health/components/health-tracker";
import { useOpenFromSearch } from '@/hooks/useOpenFromSearch'
import { MODULE_MODAL_PATH } from '@/lib/search/routeMap'

export default function Page() {
  useOpenFromSearch(MODULE_MODAL_PATH.healthEntry)
  return <HealthTracker />;
}
