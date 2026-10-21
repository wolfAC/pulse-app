import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { BackupPayload } from "@/lib/export";
import { importAppData } from "@/lib/import";
import { localDataKeys, keys } from "@/lib/query/keys";

export interface ImportCounts {
  imported: number;
  skipped: number;
  failed: number;
}

/** Imports a JSON backup (zod-validated per entity). Throws when the import fails. */
export function useImportAppData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: BackupPayload) => {
      const result = await importAppData(payload);
      if (!result.success) {
        throw result.error instanceof Error ? result.error : new Error("Import failed");
      }
      return (result.summary ?? {}) as Record<string, ImportCounts>;
    },
    onSuccess: () =>
      Promise.all(
        [...localDataKeys, keys.users.all].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
}
