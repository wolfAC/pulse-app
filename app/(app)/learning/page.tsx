"use client";
import { LearningTracker } from "@/features/learning/components/learning-tracker";
import { useOpenFromSearch } from '@/hooks/useOpenFromSearch'
import { MODULE_MODAL_PATH } from '@/lib/search/routeMap'

export default function Page() {
  useOpenFromSearch(MODULE_MODAL_PATH.learningItem)
  return <LearningTracker />;
}
