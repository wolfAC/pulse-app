"use client";

import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { orderNavItems, primaryNavItems } from "../constants";

export function BottomNav() {
  const pathname = usePathname();
  const navItemOrder = usePrefs((p) => p.navItemOrder).data;
  const navShowLabels = usePrefs((p) => p.navShowLabels).data ?? true;

  const activeRef = useRef<HTMLAnchorElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  const ordered = orderNavItems(navItemOrder);
  // Dashboard is always first, even if a saved custom order predates it.
  const dashboard = primaryNavItems.find((i) => i.href === "/")!;
  // The Assistant stays pinned at the right end of the dock while the other tabs scroll.
  const assistant = primaryNavItems.find((i) => i.href === "/assistant");
  const items = [dashboard, ...ordered.filter((item) => item.href !== "/" && item.href !== assistant?.href)];
  const assistantActive = !!assistant && pathname.startsWith(assistant.href);

  // Slide the active pill under the current tab. Positioned via the DOM
  // directly so route changes don't cost an extra render.
  useEffect(() => {
    const indicator = indicatorRef.current;
    const place = () => {
      const active = activeRef.current;
      if (!indicator) return;
      if (!active) {
        indicator.style.opacity = "0";
        return;
      }
      indicator.style.opacity = "1";
      indicator.style.width = `${active.offsetWidth}px`;
      indicator.style.transform = `translateX(${active.offsetLeft}px)`;
    };
    place();
    activeRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [pathname, navShowLabels, items.length]);

  return (
    <nav
      data-cy="bottom-nav"
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 z-50 px-3 md:hidden"
      style={{ bottom: "calc(var(--dock-gap) + env(safe-area-inset-bottom))" }}
    >
      <div className="glass pointer-events-auto relative mx-auto flex h-(--dock-height) max-w-md items-stretch overflow-hidden rounded-3xl border border-border shadow-float">
        <div
          className="no-scrollbar relative flex h-full min-w-0 flex-1 items-stretch py-1.5 pl-1.5"
          style={{
            overflowX: "scroll",
            scrollSnapType: "x mandatory",
            // Snap/scroll to the padding edge, not the border edge, so the first
            // and last tabs keep their inner gap instead of touching the dock edge.
            scrollPaddingInline: "0.375rem",
            WebkitOverflowScrolling: "touch",
            overscrollBehaviorX: "contain",
          }}
        >
          <span
            ref={indicatorRef}
            aria-hidden="true"
            className="absolute inset-y-1.5 left-0 rounded-[1.125rem] bg-primary/18 backdrop-blur-md backdrop-saturate-150 opacity-0 ring-1 ring-inset ring-primary/25 transition-[transform,width,opacity] duration-300 ease-ios dark:bg-primary/28"
          />
          {items.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                // Tabs replace each other like a native bottom bar: switching
                // tabs is not history, so Back never replays tab hops.
                replace
                ref={isActive ? activeRef : undefined}
                // "always" makes a hard fling stop on every tab instead of skipping past several.
                style={{ scrollSnapAlign: "start", scrollSnapStop: "always", minWidth: "25%" }}
                className={cn(
                  "pressable relative z-10 flex shrink-0 flex-col items-center justify-center gap-1 rounded-[1.125rem] px-2",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "text-primary-emphasis"
                    : "text-muted-foreground",
                )}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon
                  aria-hidden="true"
                  className="size-5.5"
                  strokeWidth={isActive ? 2.25 : 1.75}
                />
                {navShowLabels && (
                  <span
                    className={cn(
                      "text-[11px] leading-none tracking-tight",
                      isActive ? "font-semibold" : "font-medium",
                    )}
                  >
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
          {/* End gap equal to the start gap (padding at the end of a scroller is not
              reliably kept), so the last tab does not touch the Assistant divider. */}
          <span aria-hidden="true" className="w-1.5 shrink-0" />
        </div>
        {assistant && (
          <div className="flex w-[20%] shrink-0 items-stretch border-l border-border/60 p-1.5 pl-1" data-cy="bottom-nav-pinned">
            <Link
              href={assistant.href}
              replace
              className={cn(
                "pressable relative flex w-full flex-col items-center justify-center gap-1 rounded-[1.125rem] px-1",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                assistantActive
                  ? "bg-primary/18 text-primary-emphasis ring-1 ring-inset ring-primary/25 backdrop-blur-md backdrop-saturate-150 dark:bg-primary/28"
                  : "text-muted-foreground",
              )}
              aria-current={assistantActive ? "page" : undefined}
            >
              <assistant.icon aria-hidden="true" className="size-5.5" strokeWidth={assistantActive ? 2.25 : 1.75} />
              {navShowLabels && (
                <span className={cn("text-[11px] leading-none tracking-tight", assistantActive ? "font-semibold" : "font-medium")}>
                  {assistant.label}
                </span>
              )}
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}
