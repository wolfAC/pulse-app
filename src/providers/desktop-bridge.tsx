"use client";

import { installStaticEditRoutes } from "@/lib/desktop/static-edit-routes";
import { installSystemBars } from "@/lib/desktop/system-bars";
import { installTauriBridge } from "@/lib/desktop/tauri-bridge";

// Installed at module load (client only) so `window.desktop` exists before any
// component effect or event handler reads it.
installTauriBridge();
installStaticEditRoutes();
installSystemBars();

export function DesktopBridge() {
  return null;
}
