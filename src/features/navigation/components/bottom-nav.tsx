"use client";

import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { primaryNavItems } from "../constants";

export function BottomNav() {
  const pathname = usePathname();
  const navItemOrder = useSelector((state: RootState) => state.app.navItemOrder);
  const navShowLabels = useSelector((state: RootState) => state.app.navShowLabels);

  const activeRef = useRef<HTMLAnchorElement>(null);

  const items = (
    navItemOrder?.length
      ? navItemOrder
          .map((href) => primaryNavItems.find((i) => i.href === href))
          .filter(Boolean as unknown as <T>(x: T | undefined) => x is T)
      : primaryNavItems
  ).filter((item) => item.href !== "/");

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [pathname]);

  return (
    <nav data-cy="bottom-nav" className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80 md:hidden">
      <div className="relative">
        {/* Edge-fade affordance hinting that overflow items are scrollable */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-background to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-background to-transparent"
        />
        <div
          className="no-scrollbar py-2"
          style={{
            display: "flex",
            overflowX: "scroll",
            scrollSnapType: "x mandatory",
            WebkitOverflowScrolling: "touch",
          }}
        >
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
                ref={isActive ? activeRef : undefined}
                style={{ scrollSnapAlign: "start", minWidth: "20%" }}
                className={cn(
                  "relative flex shrink-0 flex-col items-center gap-1 rounded-lg px-2 py-2 transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
                aria-current={isActive ? "page" : undefined}
              >
                <div
                  className={cn(
                    "flex items-center justify-center rounded-full p-1.5 transition-all",
                    isActive && "bg-primary/10",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-5 transition-transform",
                      isActive && "scale-110",
                    )}
                  />
                </div>
                {navShowLabels && (
                  <span
                    className={cn(
                      "text-[10px] font-medium leading-none",
                      isActive && "font-semibold",
                    )}
                  >
                    {item.label}
                  </span>
                )}
                {isActive && (
                  <span className="absolute -top-0.5 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary" />
                )}
              </Link>
            );
          })}
        </div>
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
