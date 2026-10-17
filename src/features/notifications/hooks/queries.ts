import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { notificationsRepo } from "@/repositories/notificationsRepo";

import { Notification } from "../types";

// Read-only query hooks. Writes live in ./mutations.ts and invalidate `keys.notifications.all`.

export function useNotifications({ userEmail }: { userEmail?: string } = {}) {
  const email = userEmail ?? "";
  const list = useQuery({
    queryKey: keys.notifications.list(email),
    queryFn: () => notificationsRepo.getNotifications(email),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  const unread = useQuery({
    queryKey: [...keys.notifications.list(email), "unread"],
    queryFn: () => notificationsRepo.getUnreadCount(email),
    enabled: !!userEmail,
    ...localQueryOptions,
  });

  return {
    notifications: (list.data ?? []) as Notification[],
    unreadCount: unread.data ?? 0,
    // No email → empty list, not loading (matches the previous behaviour).
    isLoading: !!userEmail && list.isPending,
  };
}
