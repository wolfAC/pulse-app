import { usePathname, useRouter, useSearchParams } from "next/navigation";

export const UPGRADE_PARAM = "upgrade";

/** Opens the upgrade dialog via the `?upgrade=1` URL param, so it works from anywhere. */
export function useOpenPremiumModal() {
  const router = useRouter();
  const pathname = usePathname();

  return () => {
    const params = new URLSearchParams(window.location.search);
    params.set(UPGRADE_PARAM, "1");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };
}

/** Whether the upgrade dialog was requested via URL. Needs a Suspense boundary. */
export function useIsPremiumModalRequested() {
  return useSearchParams().get(UPGRADE_PARAM) === "1";
}
