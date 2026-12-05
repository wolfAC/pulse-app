"use client";

import { installTauriBridge } from "@/lib/desktop/tauri-bridge";

// Installed at module load (client only) so `window.desktop` exists before any
// component effect or event handler reads it.
installTauriBridge();

export function DesktopBridge() {
  return null;
}
