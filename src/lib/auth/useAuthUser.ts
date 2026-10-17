import { skipToken, useQuery } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";

import type { AuthSession } from "./session";

/**
 * The signed-in session. Written only by AuthListener / useAuth actions via setQueryData,
 * so it stays `pending` until the first auth state is known.
 */
export function useAuthUser<T = AuthSession>(select?: (session: AuthSession) => T) {
  return useQuery({
    queryKey: keys.auth.user,
    queryFn: skipToken,
    staleTime: Infinity,
    gcTime: Infinity,
    select,
  });
}
