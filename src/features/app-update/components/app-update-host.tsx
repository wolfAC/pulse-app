"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";

import { useCurrentEmail } from "@/hooks/use-auth-email";
import { ToastAction } from "@/components/ui/toast";
import { toast } from "@/hooks/use-toast";
import { keys } from "@/lib/query/keys";

import { announceUpdate } from "../lib/announce";
import { useCheckForUpdate, useInstallUpdate, useUpdateDialog } from "../hooks/mutations";
import { useAppUpdate } from "../hooks/queries";
import { UpdateDialog } from "./update-dialog";

/** How often an open app looks for a release (the desktop shell also has a Rust checker that runs in the tray). */
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
/** Coming back to the app re-checks when the last check is older than this. */
const RECHECK_ON_FOCUS_MS = 60 * 60 * 1000;

/**
 * Mounted once in the app layout. It looks for a release (at launch, every 6 hours, when the app comes
 * back to the foreground, and when the desktop background checker reports one), tells the person once per
 * version (notification center + OS notification), and owns the download popup.
 */
export function AppUpdateHost() {
  const email = useCurrentEmail();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const state = useAppUpdate();
  const check = useCheckForUpdate();
  const install = useInstallUpdate();
  const setDialogOpen = useUpdateDialog();
  const emailRef = useRef(email);
  emailRef.current = email;
  const lastCheckedRef = useRef<number | undefined>(undefined);
  lastCheckedRef.current = state.lastCheckedAt;

  // Look, then announce. Errors stay quiet: a background check must never nag about being offline.
  const runCheck = useCallback(async () => {
    try {
      const { state: next } = await check.mutateAsync();
      if (next.phase !== "available" || !next.version || !emailRef.current) return;
      if (await announceUpdate(emailRef.current, next.version)) {
        await queryClient.invalidateQueries({ queryKey: keys.notifications.all });
        toast({ title: "Update available", description: `Pulse ${next.version} is ready.`,
          action: (
            <ToastAction altText="See what's new and update" onClick={() => setDialogOpen(true)}>
              View
            </ToastAction>
          ),
        });
      }
    } catch {
      /* offline, no release yet, or an unsupported build */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `check` is a new object every render
  }, [queryClient]);

  // Signed in: check at launch, then on a timer, on return to the foreground, and on the Rust checker's say-so.
  useEffect(() => {
    if (!email) return;
    void runCheck();
    const timer = setInterval(() => void runCheck(), CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const last = lastCheckedRef.current;
      if (!last || Date.now() - last > RECHECK_ON_FOCUS_MS) void runCheck();
    };
    document.addEventListener("visibilitychange", onVisible);
    const stopNative = window.desktop?.onUpdateAvailable?.(() => void runCheck());
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      stopNative?.();
    };
  }, [email, runCheck]);

  // Clicking the notification lands on /settings?update=1: open the popup and drop the param.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("update") !== "1") return;
    url.searchParams.delete("update");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    if (state.phase === "idle" && !state.lastCheckedAt) void runCheck().then(() => setDialogOpen(true));
    else setDialogOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a navigation should re-read the URL
  }, [pathname]);

  const handleDownload = () => {
    install.mutate(undefined, {
      onSuccess: () => {
        if (queryClient.getQueryData<{ phase: string }>(keys.appUpdate.state)?.phase === "handed-off") {
          toast({ title: "Download started", description: "Open the downloaded file to install the update." });
        }
      },
      onError: (error) =>
        toast({
          variant: "destructive",
          title: "Update failed",
          description: error instanceof Error ? error.message : "Could not install the update.",
        }),
    });
  };

  return <UpdateDialog state={state} onOpenChange={setDialogOpen} onDownload={handleDownload} />;
}
