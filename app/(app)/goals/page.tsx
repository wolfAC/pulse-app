"use client";
import { GoalsTracker } from "@/features/goals/components/goals-tracker";
import { useOpenFromSearch } from '@/hooks/useOpenFromSearch'
import { MODULE_MODAL_PATH } from '@/lib/search/routeMap'

export default function Page() {
  useOpenFromSearch(MODULE_MODAL_PATH.goal)
  return <GoalsTracker />;
}
