"use client";
import { HabitsTracker } from "@/features/habits/components/habits-tracker";
import { useOpenFromSearch } from '@/hooks/useOpenFromSearch'
import { MODULE_MODAL_PATH } from '@/lib/search/routeMap'

export default function Page() {
  useOpenFromSearch(MODULE_MODAL_PATH.habit)
  return <HabitsTracker />;
}
