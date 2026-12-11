"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNotifications } from "@/features/notifications/hooks/queries";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { ArrowLeft, Bell, Command, Search, X } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { getInitials, cn } from "@/lib/utils";
import { TopNavbarProps } from "../types";
import { useAuth } from "@/providers/AuthProvider";

export function TopNavbar({
  onSearchOpen,
  searchOpen,
  searchQuery,
  onSearchQueryChange,
  onSearchClose,
}: TopNavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const { user, currentEmail } = useAuth();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const isMobileSearch = isMobile && searchOpen;
  // The Android WebView focuses the first focusable element (this input) on
  // load with no tap, which would open search and the keyboard at launch.
  // Only treat focus as intent once the user has actually interacted.
  const userInteracted = useRef(false);

  useEffect(() => {
    const mark = () => {
      userInteracted.current = true;
    };
    const events = ["pointerdown", "touchstart", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, mark, { capture: true, once: true }));
    return () => events.forEach((e) => window.removeEventListener(e, mark, { capture: true }));
  }, []);

  // Search can close from outside the header (result tapped → route change),
  // so drop focus here too or the keyboard would stay up on the next page.
  useEffect(() => {
    if (!searchOpen) searchInputRef.current?.blur();
  }, [searchOpen]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        onSearchOpen();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onSearchOpen]);

  const initials = getInitials(user?.name);
  const isOnNotifications = pathname === "/notifications";
  const isOnSettings = pathname?.startsWith("/settings");

  const { unreadCount } = useNotifications({
    userEmail: currentEmail ?? undefined,
  });

  // On desktop the bar is exactly 3.5rem including its border, the same height as
  // the sidebar's logo band, so the two divider lines meet on one line.
  return (
    <header className="glass safe-top sticky top-0 z-50 border-b border-border lg:h-14">
      <div className="flex h-14 items-center gap-3 px-4 lg:h-13.75 lg:px-6">
        {!isMobile && <SidebarTrigger className="-ml-1 rounded-full" />}

        <div className="flex-1 min-w-0">
          {isMobile ? (
            // On mobile the pill is a real input: focusing it (inside the
            // tap gesture) opens search and brings up the keyboard, while the
            // header stays put and results fill the screen beneath it.
            <div className="relative">
              {isMobileSearch ? (
                // While searching, the magnifier becomes a back arrow that
                // leaves search (replaces the old "Cancel" text button).
                <button
                  type="button"
                  data-cy="global-search-close"
                  aria-label="Close search"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={onSearchClose}
                  className="pressable absolute left-1.5 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-primary-emphasis animate-in fade-in-0 duration-200"
                >
                  <ArrowLeft aria-hidden="true" className="size-4.5" />
                </button>
              ) : (
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors"
                />
              )}
              <input
                ref={searchInputRef}
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                data-cy="global-search-trigger"
                role="combobox"
                aria-label="Search"
                aria-expanded={isMobileSearch}
                aria-controls={isMobileSearch ? "global-search-listbox" : undefined}
                aria-autocomplete="list"
                placeholder="Search"
                value={isMobileSearch ? searchQuery : ""}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                onFocus={(e) => {
                  if (!userInteracted.current) {
                    e.currentTarget.blur();
                    return;
                  }
                  if (!searchOpen) onSearchOpen();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") onSearchClose();
                  // Enter just dismisses the keyboard so the results are visible
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                className={cn(
                  "h-10 w-full rounded-full pl-10 text-base text-foreground outline-none transition-[background-color,box-shadow] duration-200 ease-ios placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden",
                  searchQuery && isMobileSearch ? "pr-9" : "pr-4",
                  isMobileSearch
                    ? "bg-foreground/8 ring-2 ring-primary/30"
                    : "bg-foreground/5 dark:bg-foreground/6",
                )}
              />
              {isMobileSearch && searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onSearchQueryChange("");
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-foreground/15 text-foreground/70"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </div>
          ) : (
            <Button
              variant="ghost"
              onClick={onSearchOpen}
              data-cy="global-search-trigger"
              className="relative h-10 w-full max-w-sm justify-start rounded-full bg-foreground/5 px-4 text-sm font-normal text-muted-foreground hover:bg-foreground/8 hover:text-muted-foreground sm:w-64 md:w-80 dark:bg-foreground/6 dark:hover:bg-foreground/9"
            >
              <Search aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline-flex">Search anything</span>
              <span className="sm:hidden">Search</span>
              <kbd className="pointer-events-none absolute right-3 top-1/2 hidden h-5 -translate-y-1/2 select-none items-center gap-0.5 rounded-md bg-background/70 px-1.5 font-sans text-[11px] font-medium text-muted-foreground sm:flex">
                <Command aria-hidden="true" className="size-3" />K
              </kbd>
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "relative size-10 overflow-visible rounded-full",
                isOnNotifications && "bg-primary/10 text-primary-emphasis",
              )}
              onClick={() => router.push("/notifications")}
            >
              <Bell aria-hidden="true" className="size-5" />
              {unreadCount > 0 && (
                <Badge className="pointer-events-none absolute -top-0.5 -right-0.5 flex size-5 min-w-5 items-center justify-center rounded-full border-2 border-background bg-destructive p-0 text-[11px] tabular-nums text-destructive-foreground">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Badge>
              )}
              <span className="sr-only">
                {unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
              </span>
            </Button>

            {isMobile && (
              <Button
                variant="ghost"
                className={cn(
                  "relative size-10 rounded-full p-0",
                  isOnSettings &&
                    "ring-2 ring-primary ring-offset-2 ring-offset-background",
                )}
                onClick={() => router.push("/settings")}
                aria-label="Settings"
              >
                <Avatar className="size-9">
                  <AvatarImage src={user?.avatar} alt="" />
                  <AvatarFallback className="bg-primary/15 text-sm font-semibold text-primary-emphasis">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </Button>
            )}
        </div>
      </div>
    </header>
  );
}
