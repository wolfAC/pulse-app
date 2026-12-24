import { useQuery } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";

import { AppUpdateState, INITIAL_UPDATE_STATE } from "../types";

/**
 * The update flow's state. It lives in the query cache (the app's only state layer) and is written by
 * the mutations in ./mutations.ts as the check and the download progress. Never fetches by itself.
 */
export function useAppUpdate<T = AppUpdateState>({ select }: { select?: (s: AppUpdateState) => T } = {}) {
  return useQuery({
    queryKey: keys.appUpdate.state,
    queryFn: () => INITIAL_UPDATE_STATE,
    initialData: INITIAL_UPDATE_STATE,
    staleTime: Infinity,
    gcTime: Infinity,
    select,
  }).data as T;
}
