import { Bell, Menu, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { usePopOpen } from "@/hooks/use-pop";
import { Button } from "@/components/ui/button";
import { ZensoIcon } from "@/components/ui/zenso-logo";
import { useNotifications } from "@/features/notifications/hooks/queries";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { cn } from "@/lib/utils";
import { areaFor } from "../constants/areas";
import { AreaMenu, ContextSegments, SignOutButton, useOrderedAreas } from "./area-menu";

/** One of the smaller places on the side plate. */
const TILE =
  "flex h-10 min-w-0 cursor-pointer items-center gap-2 bg-tint px-3 text-[0.9375rem] font-semibold whitespace-nowrap outline-none transition-colors duration-200 hover:bg-foreground/20 focus-visible:underline aria-[current=page]:bg-foreground aria-[current=page]:text-background max-lg:px-2 max-lg:text-[0.8125rem] [&_svg]:size-4.5 [&_svg]:shrink-0 max-lg:[&_svg]:hidden";

/** The areas on the side plate of a desktop. */
function SideNav({ current }: { current: string }) {
  const { main, more } = useOrderedAreas();
  const item = "outline-none focus-visible:underline aria-[current=page]:slant aria-[current=page]:bg-foreground aria-[current=page]:text-background";
  return (
    <nav aria-label="Main navigation" className="no-scrollbar mb-auto -ml-2.5 flex min-h-0 flex-col items-start overflow-y-auto pb-4 pl-2.5 max-md:hidden" data-cy="side-nav">
      <div className="mb-[clamp(1.25rem,3.25vh,2.25rem)] flex items-center gap-2.5" data-cy="sidebar-logo">
        <ZensoIcon className="size-7.5" />
        <span className="text-[1.375rem] leading-none font-bold tracking-[-0.035em]" data-cy="sidebar-wordmark">zenso</span>
      </div>
      {main.map((a) => (
        <Link key={a.id} href={a.href} aria-current={current === a.id ? "page" : undefined} className={cn(item, "-ml-2.5 flex h-[clamp(2.5rem,5vh,3.125rem)] shrink-0 items-center pr-5.5 pl-2.5 text-[1.6875rem] font-bold tracking-[-0.04em]")}>
          {a.label}
        </Link>
      ))}
      {/* Pairs that lock along the diagonal, as wide as the switch below. */}
      <div className="mt-[clamp(1rem,3.25vh,2.25rem)] grid w-60 max-w-full shrink-0 grid-cols-[1.3fr_1fr] gap-2 [--cut:1.125rem]" data-cy="side-nav-more">
        {more.map((a, i) => (
          <Link key={a.id} href={a.href} aria-current={current === a.id ? "page" : undefined} className={cn(TILE, i % 2 ? "-ml-4.5 slant-start pl-6.5 max-lg:pl-6" : "slant")}>
            <a.icon aria-hidden="true" />
            {a.label}
          </Link>
        ))}
        <SignOutButton className={cn(TILE, "col-span-2")} />
      </div>
      <ContextSegments className="mt-[clamp(1rem,3.25vh,2.25rem)] w-60 max-w-full shrink-0 max-lg:*:flex-auto max-lg:*:px-1.5 max-lg:*:text-[0.8125rem]" />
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
  const [menu, setMenu] = usePopOpen("menu");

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
      <aside className="plate-upper plate on-blue">
        <SideNav current={area.id} />
        <div id="plate-lead" className="contents" />
      </aside>
      <div id="plate-line" className="contents" />
      <header className="plate-bar max-md:on-blue">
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
      <AreaMenu open={menu} onOpenChange={setMenu} />
    </div>
  );
}
