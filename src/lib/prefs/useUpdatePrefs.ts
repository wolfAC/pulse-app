import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { prefsRepo } from "@/repositories/prefsRepo";

import type { Prefs } from "./types";

export function useUpdatePrefs() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Prefs>) => prefsRepo.updatePrefs(patch),
    onSuccess: (prefs) => queryClient.setQueryData(keys.prefs, prefs),
  });
}
