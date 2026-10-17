import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { userRepo } from "@/repositories/userRepo";

/** Local (PIN) accounts registered on this device. */
export function useUsers() {
  const query = useQuery({
    queryKey: keys.users.list,
    queryFn: () => userRepo.getAllUsers(),
    ...localQueryOptions,
  });
  return {
    users: query.data ?? [],
    isLoading: query.isPending,
    error: query.error,
    /** Fresh read, e.g. at login submit when the cached list may still be loading. */
    fetchUsers: async () => (await query.refetch()).data ?? [],
  };
}

/** A single local account by email; `null` when it doesn't exist. */
export function useUser(email: string | null | undefined) {
  const query = useQuery({
    queryKey: keys.users.detail(email ?? ""),
    queryFn: async () => (await userRepo.getUser(email as string)) ?? null,
    enabled: !!email,
    ...localQueryOptions,
  });
  return { user: query.data, isLoading: !!email && query.isPending, error: query.error };
}
