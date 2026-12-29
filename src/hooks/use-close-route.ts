"use client";

import { useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { areaHome } from "@/lib/area-home";

/** The history entry in use. Older browsers have no Navigation API; there the path stands in for it. */
function currentEntry(): string {
  const { navigation } = window as Window & { navigation?: { currentEntry?: { key: string } | null } };
  return navigation?.currentEntry?.key ?? window.location.pathname;
}

// The entry the app was opened on. Read when the app starts (the app layout loads this file), before anything is opened.
const landing = typeof window === "undefined" ? undefined : currentEntry();

/**
 * Leaves an add or edit page: back to where it was opened from. A page opened by its address has nothing of the app
 * before it, so that one ends on its area instead.
 */
export function useCloseRoute(): () => void {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(() => {
    if (currentEntry() === landing) router.replace(areaHome(pathname));
    else router.back();
  }, [router, pathname]);
}
