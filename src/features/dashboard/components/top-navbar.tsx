"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { Bell, Command, Search } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import { getInitials, cn } from "@/lib/utils";
import { TopNavbarProps } from "../types";
import Link from "next/link";
import { useAuth } from "@/providers/AuthProvider";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { setActiveContext, type ActiveContext } from "@/store/slices/app";
import { ContextLogoMenu } from "@/components/ui/context-logo-menu";

export function TopNavbar({ onSearchOpen }: TopNavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const { user, currentEmail } = useAuth();
  const dispatch = useDispatch();
  const activeContext = useSelector((state: RootState) => state.app.activeContext);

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

  return (
    <header className="sticky top-0 z-50 flex h-14 items-center gap-4 border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 px-4 lg:px-6">
      {isMobile ? (
        <ContextLogoMenu
          activeContext={activeContext}
          onContextChange={(ctx: ActiveContext) => dispatch(setActiveContext(ctx))}
        />
      ) : (
        <SidebarTrigger className="-ml-1" />
      )}

      <div className="flex-1">
        <Button
          variant="outline"
          onClick={onSearchOpen}
          data-cy="global-search-trigger"
          className="relative h-9 w-full max-w-sm justify-start text-sm text-muted-foreground sm:w-64 md:w-80"
        >
          <Search className="mr-2 size-4" />
          <span className="hidden sm:inline-flex">Search anything...</span>
          <span className="sm:hidden">Search...</span>
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 hidden h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium sm:flex">
            <Command className="size-3" />K
          </kbd>
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="relative overflow-visible hover:bg-transparent! hover:text-primary"
          onClick={() => router.push("/notifications")}
        >
          <Bell className={cn("size-5", isOnNotifications && "text-primary")} />
          {unreadCount > 0 && (
            <Badge className="absolute -top-0.5 -right-0.5 size-5 min-w-5 rounded-full p-0 flex items-center justify-center text-[10px] bg-primary pointer-events-none">
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
          <span className="sr-only">Notifications</span>
        </Button>

        {isMobile && (
          <Button
            variant="ghost"
            className={cn(
              "relative size-9 rounded-full",
              isOnSettings &&
                "ring-2 ring-primary ring-offset-1 ring-offset-background",
            )}
            onClick={() => router.push("/settings")}
          >
            <Avatar className="size-8">
              <AvatarImage src={user?.avatar} alt={user?.name ?? "User"} />
              <AvatarFallback className="bg-primary/10 text-primary text-lg font-medium">
                {initials}
              </AvatarFallback>
            </Avatar>
          </Button>
        )}
      </div>
    </header>
  );
}
