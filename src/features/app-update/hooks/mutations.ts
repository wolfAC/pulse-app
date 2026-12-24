import { useMutation, useQueryClient } from "@tanstack/react-query";

import { checkForAppUpdate } from "@/features/settings/lib/app-maintenance";
import { keys } from "@/lib/query/keys";

import { AppUpdateState, INITIAL_UPDATE_STATE } from "../types";

// No toasts here: the host / screen owns feedback.

function useUpdateStateWriter() {
  const queryClient = useQueryClient();
  const read = () => queryClient.getQueryData<AppUpdateState>(keys.appUpdate.state) ?? INITIAL_UPDATE_STATE;
  const patch = (next: Partial<AppUpdateState>) =>
    queryClient.setQueryData<AppUpdateState>(keys.appUpdate.state, { ...read(), ...next });
  return { read, patch };
}

type Apply = Extract<Awaited<ReturnType<typeof checkForAppUpdate>>, { status: "available" }>["apply"];
// The native "apply" of the update found by the last check. Held here, not in the cache: it is a function.
let pendingApply: Apply | undefined;

/** Looks for a newer release. Resolves with what was found and the new state; leaves a running download alone. */
export function useCheckForUpdate() {
  const { read, patch } = useUpdateStateWriter();
  return useMutation({
    mutationFn: async (): Promise<{ status: "available" | "up-to-date" | "unsupported"; state: AppUpdateState }> => {
      const busy = read().phase;
      if (busy === "downloading" || busy === "installing") return { status: "available", state: read() };
      const result = await checkForAppUpdate();
      const lastCheckedAt = Date.now();
      if (result.status === "available") {
        pendingApply = result.apply;
        patch({
          phase: "available",
          version: result.version,
          notes: result.notes,
          manual: result.manual === true,
          downloaded: 0,
          total: undefined,
          error: undefined,
          lastCheckedAt,
        });
      } else {
        pendingApply = undefined;
        patch({ phase: "idle", version: undefined, notes: undefined, lastCheckedAt });
      }
      return { status: result.status, state: read() };
    },
  });
}

/** Downloads and installs the update found by the last check, streaming progress into the state. */
export function useInstallUpdate() {
  const { read, patch } = useUpdateStateWriter();
  return useMutation({
    mutationFn: async (): Promise<void> => {
      if (!pendingApply) throw new Error("No update to install. Check for updates first.");
      const manual = read().manual === true;
      patch({ phase: "downloading", downloaded: 0, total: undefined, error: undefined });
      try {
        await pendingApply((p) => patch({ phase: p.phase, downloaded: p.downloaded, total: p.total }));
        // Desktop restarts before this point; Android has handed the file to the system.
        patch({ phase: manual ? "handed-off" : "installing" });
      } catch (error) {
        patch({ phase: "error", error: error instanceof Error ? error.message : "Could not install the update." });
        throw error;
      }
    },
  });
}

/** Opens or closes the update popup. */
export function useUpdateDialog() {
  const { patch } = useUpdateStateWriter();
  return (open: boolean) => patch({ dialogOpen: open });
}
