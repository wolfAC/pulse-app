"use client";

import { usePathname } from "next/navigation";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Key on the top-level section only (e.g. "health"), not the full pathname.
  // Add/edit dialogs render as intercepted routes nested under the same
  // section (e.g. /health/vital/add) — keying on the full pathname would
  // change on every dialog open/close and remount the whole section
  // (including the page underneath the modal), discarding its state and
  // re-triggering this fade/slide-in animation like a full page reload.
  const section = pathname.split("/")[1] ?? "";
  return (
    <div
      key={section}
      className="h-full animate-in fade-in-0 slide-in-from-bottom-2 duration-300 ease-out"
    >
      {children}
    </div>
  );
}
