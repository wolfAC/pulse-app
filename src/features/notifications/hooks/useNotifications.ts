import { useLiveQuery } from "dexie-react-hooks";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { notificationsRepo } from "@/repositories/notificationsRepo";
import { Notification as EventType } from "../types";

export function useNotifications({ userEmail }: { userEmail?: string } = {}) {
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );
  const email = userEmail || currentEmail;

  const notifications = useLiveQuery(async () => {
    if (!email) return [];
    return await notificationsRepo.getNotifications(email);
  }, [email]);

  const unreadCount = useLiveQuery(async () => {
    if (!email) return 0;
    return await notificationsRepo.getUnreadCount(email);
  }, [email]);

  return {
    notifications: (notifications || []) as EventType[],
    unreadCount: unreadCount || 0,
    isLoading: notifications === undefined,
  };
}
