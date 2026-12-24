import { useQuery } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import type { BackgroundState } from "@/types/global";

/** Tray and launch-at-login state. Only the Tauri desktop app has it; everywhere else it stays undefined. */
export function useBackgroundState() {
  const supported =
    typeof window !== "undefined" &&
    !!window.desktop?.getBackgroundState &&
    !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return useQuery<BackgroundState>({
    queryKey: keys.desktopBackground,
    queryFn: () => window.desktop!.getBackgroundState!(),
    enabled: supported,
    staleTime: Infinity,
  });
}
