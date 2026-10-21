import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { notificationsRepo } from "@/repositories/notificationsRepo";

// Mutation hooks: call the repo, then invalidate. No toasts here — the screen owns feedback.

function useInvalidateNotifications() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.notifications.all });
}

export function useCreateNotification() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: (input: Parameters<typeof notificationsRepo.createNotification>[0]) =>
      notificationsRepo.createNotification(input),
    onSuccess: invalidate,
  });
}

export function useMarkNotificationRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({ mutationFn: (id: string) => notificationsRepo.markAsRead(id), onSuccess: invalidate });
}

export function useMarkAllNotificationsRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: (userEmail: string) => notificationsRepo.markAllAsRead(userEmail),
    onSuccess: invalidate,
  });
}

export function useDeleteNotification() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: (id: string) => notificationsRepo.deleteNotification(id),
    onSuccess: invalidate,
  });
}
