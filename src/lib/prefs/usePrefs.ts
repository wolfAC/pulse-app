import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { prefsRepo } from "@/repositories/prefsRepo";

import type { Prefs } from "./types";

/** Device prefs. Read a single field with `select` to avoid re-rendering on unrelated changes. */
export function usePrefs<T = Prefs>(select?: (prefs: Prefs) => T) {
  return useQuery({
    queryKey: keys.prefs,
    queryFn: () => prefsRepo.getPrefs(),
    ...localQueryOptions,
    select,
  });
}
