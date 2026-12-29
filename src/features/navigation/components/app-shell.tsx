"use client";

import { Bell, Menu, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ZensoIcon } from "@/components/ui/zenso-logo";
import { useNotifications } from "@/features/notifications/hooks/queries";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { cn } from "@/lib/utils";
import { areaFor, PHONE_TONE_CLASS, TONE_CLASS } from "../constants/areas";
import { AreaMenu, ContextSegments, SignOutButton, useOrderedAreas } from "./area-menu";

/** The areas on the side plate of a desktop. */
function SideNav({ current }: { current: string }) {
  const { main, more } = useOrderedAreas();
  const item = "outline-none focus-visible:underline aria-[current=page]:slant aria-[current=page]:bg-foreground aria-[current=page]:text-background";
  return (
    <nav aria-label="Main navigation" className="no-scrollbar mb-auto -ml-2.5 flex min-h-0 flex-col items-start overflow-y-auto pb-4 pl-2.5 max-md:hidden" data-cy="side-nav">
      <div className="mb-5 flex items-center gap-2.5" data-cy="sidebar-logo">
        <ZensoIcon className="size-7.5" />
        <span className="text-[1.375rem] leading-none font-bold tracking-[-0.035em]" data-cy="sidebar-wordmark">zenso</span>
      </div>
      {main.map((a) => (
        <Link key={a.id} href={a.href} aria-current={current === a.id ? "page" : undefined} className={cn(item, "-ml-2.5 flex h-10 shrink-0 items-center pr-5.5 pl-2.5 text-[1.6875rem] font-bold tracking-[-0.04em]")}>
          {a.label}
        </Link>
      ))}
      <div className="mt-3 grid grid-cols-2 gap-x-4">
        {more.map((a) => (
          <Link key={a.id} href={a.href} aria-current={current === a.id ? "page" : undefined} className={cn(item, "-ml-2 flex h-9 items-center justify-self-start pr-4.5 pl-2 font-medium")}>
            {a.label}
          </Link>
        ))}
        <SignOutButton className="-ml-2 flex h-9 items-center gap-2 px-2 font-medium whitespace-nowrap outline-none focus-visible:underline [&_svg]:hidden" />
      </div>
      <ContextSegments className="mt-3 w-60 max-w-full shrink-0 max-lg:*:flex-auto max-lg:*:px-1.5 max-lg:*:text-[0.8125rem]" />
    </nav>
  );
}

function Bells() {
  const email = useCurrentEmail();
  const { unreadCount } = useNotifications({ userEmail: email ?? undefined });
  return (
    <Button asChild variant="ghost" size="icon" className="relative overflow-visible">
      <Link href="/notifications">
        <Bell aria-hidden="true" className="size-6" />
        {unreadCount > 0 && (
          <span aria-hidden="true" className="absolute top-0.5 right-0.5 grid h-4.5 min-w-4.5 place-items-center bg-foreground px-1 text-xs font-bold text-(--badge-ink,var(--background)) tabular-nums">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
        <span className="sr-only">{unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}</span>
      </Link>
    </Button>
  );
}

/**
 * What stays while pages change: the upper plate, its line, the bar with the page's name, and the dock. A page fills
 * the slots (ids below) through PlateScreen.
 */
export function AppShell({ children, onSearch }: { children: ReactNode; onSearch: () => void }) {
  const area = areaFor(usePathname());
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key !== "k") return;
      e.preventDefault();
      onSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSearch]);

  return (
    <div className="plate-shell" data-area={area.id} data-lead={area.lead}>
      <aside className={cn("plate-upper plate", TONE_CLASS[area.tone])}>
        <SideNav current={area.id} />
        <div id="plate-lead" className="contents" />
      </aside>
      <div id="plate-line" className="contents" />
      <header className={cn("plate-bar", PHONE_TONE_CLASS[area.tone])}>
        <div className="plate-title">
          <h1>{area.label}</h1>
          <div id="plate-hello" className="contents" />
        </div>
        <div className="plate-tools">
          <div id="plate-actions" className="contents" />
          <Button variant="ghost" size="icon" onClick={onSearch} aria-label="Search" data-cy="global-search-trigger">
            <Search aria-hidden="true" className="size-6" />
          </Button>
          <Bells />
        </div>
      </header>
      <main id="app-content" className="plate-content">{children}</main>
      <nav aria-label="Primary" data-cy="bottom-nav" className="plate-dock">
        <button type="button" className="plate-dock-menu" onClick={() => setMenu(true)} aria-haspopup="dialog" aria-label={`Menu, ${area.label}`} data-cy="open-menu">
          <area.icon aria-hidden="true" className="size-6 shrink-0" />
          <span className="flex-1 truncate">{area.label}</span>
          <Menu aria-hidden="true" className="size-6 shrink-0" />
        </button>
        <div id="plate-add" className="contents" />
      </nav>
      <AreaMenu open={menu} onOpenChange={setMenu} onSearch={onSearch} />
    </div>
  );
}
