"use client";
import { useEffect } from "react";
import { ToastAction } from "@/components/ui/toast";
import { toast } from "@/hooks/use-toast";

/**
 * Tauri shell only (desktop + Android): checks for a new release once on launch and offers to
 * install it. No-op on the web and in builds without updater config.
 */
export function useDesktopUpdates() {
  useEffect(() => {
    const desktop = window.desktop;
    if (!desktop?.installUpdate) return;

    let cancelled = false;
    void desktop.checkForUpdates().catch((): { status: string; result?: unknown } => ({ status: "error" })).then((res) => {
      if (cancelled || res.status !== "available") return;
      const info = res.result as { version?: string; manual?: boolean } | undefined;
      const version = info?.version;
      // Android downloads the APK and the user installs it; desktop restarts itself.
      const manual = info?.manual === true;
      toast({
        title: "Update available",
        description: version
          ? `Pulse ${version} is ready to ${manual ? "download" : "install"}.`
          : "A new version of Pulse is ready.",
        action: (
          <ToastAction
            altText={manual ? "Download the update" : "Install the update and restart Pulse"}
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
            {manual ? "Download" : "Install \u0026 restart"}
          </ToastAction>
        ),
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);
}
