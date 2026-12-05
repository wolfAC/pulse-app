"use client";
import { useEffect } from "react";
import { ToastAction } from "@/components/ui/toast";
import { toast } from "@/hooks/use-toast";

/**
 * Desktop shell only: checks for a new release once on launch and offers to
 * install it. No-op on the web, mobile and in builds without updater config.
 */
export function useDesktopUpdates() {
  useEffect(() => {
    const desktop = window.desktop;
    if (!desktop?.installUpdate) return;

    let cancelled = false;
    void desktop.checkForUpdates().then((res) => {
      if (cancelled || res.status !== "available") return;
      const version = (res.result as { version?: string } | undefined)?.version;
      toast({
        title: "Update available",
        description: version ? `Pulse ${version} is ready to install.` : "A new version of Pulse is ready.",
        action: (
          <ToastAction
            altText="Install the update and restart Pulse"
            onClick={() => {
              void desktop.installUpdate!().catch((error: unknown) =>
                toast({
                  variant: "destructive",
                  title: "Update failed",
                  description: error instanceof Error ? error.message : "Could not install the update.",
                }),
              );
            }}
          >
            Install &amp; restart
          </ToastAction>
        ),
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);
}
