import { useAuthUser } from "@/lib/auth/useAuthUser";

/** The current signed-in user's email, or "" while signed out / resolving. */
export function useCurrentEmail(): string {
  return useAuthUser((session) => session.currentEmail).data ?? "";
}
