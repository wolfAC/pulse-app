"use client";
import { NotificationsTracker } from "@/features/notifications/components/notifications-tracker";
import { useOpenFromSearch } from '@/hooks/useOpenFromSearch'
import { MODULE_MODAL_PATH } from '@/lib/search/routeMap'

export default function Page() {
  useOpenFromSearch(MODULE_MODAL_PATH.notification)
  return <NotificationsTracker />;
}
