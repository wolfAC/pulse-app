import { format } from "date-fns";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import type { ActiveContext } from "@/lib/prefs/types";
import { afterPops } from "@/hooks/use-pop";
import { cn } from "@/lib/utils";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { useAuth } from "@/providers/AuthProvider";
import { orderNavItems } from "../constants";
import { AREAS, areaFor, type Area } from "../constants/areas";
import { useAreaLeads } from "../hooks/use-area-leads";
import { useAreaOn } from "../hooks/use-area-on";

const CONTEXTS: { value: ActiveContext; label: string }[] = [
  { value: "all", label: "All" },
  { value: "personal", label: "Personal" },
  { value: "work", label: "Work" },
];
const LINK = "flex h-11 items-center gap-2 text-[0.9375rem] font-semibold outline-none focus-visible:underline";

/** Areas that are on and have a number of their own, in the user's order, home first; then the rest. */
export function useOrderedAreas(): { main: Area[]; more: Area[] } {
  const order = usePrefs((p) => p.navItemOrder).data;
  const isOn = useAreaOn();
  const hrefs = orderNavItems(order).map((i) => i.href);
  const main = AREAS.filter((a) => a.lead && isOn(a.id)).sort((a, b) => (a.id === "home" ? -1 : b.id === "home" ? 1 : hrefs.indexOf(a.href) - hrefs.indexOf(b.href)));
  return { main, more: AREAS.filter((a) => !a.lead) };
}

/** All, personal or work: what the whole app shows. */
export function ContextSegments({ className }: { className?: string }) {
  const context = usePrefs((p) => p.activeContext).data ?? "all";
  const update = useUpdatePrefs();
  return (
    <Segments
      label="Show"
      value={context}
      onValueChange={(activeContext) => update.mutate({ activeContext })}
      options={CONTEXTS}
      dataCy="context-switch"
      className={className}
    />
  );
}

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className ?? LINK} onClick={() => setOpen(true)} data-cy="sign-out">
        <LogOut aria-hidden="true" className="size-4.5" /> Sign out
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>You will be returned to the login screen.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                await signOut();
                router.replace("/login");
              }}
            >
              Sign out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

type Go = (href: string) => (e: MouseEvent) => void;

/** How long the picked tile grows before the menu leaves. */
const GROW_MS = 220;

const TILE =
  "flex h-full min-h-22 flex-col justify-between gap-2 overflow-hidden bg-tint px-4 py-3 [@media(max-height:44rem)]:min-h-14 [@media(max-height:44rem)]:justify-center [@media(max-height:44rem)]:py-1 [@media(max-height:44rem)]:[&>svg]:hidden outline-none transition-colors duration-200 focus-visible:underline " +
  "data-[picked=true]:bg-primary data-[picked=true]:text-primary-foreground";

/**
 * The areas in pairs, parted by the cut. Each shows its number; the picked one is wide and says what it means, and the
 * one beside it makes room. A tap grows the tile first, then opens the area.
 */
function MenuTiles({ onGo }: { onGo: Go }) {
  const current = areaFor(usePathname());
  const [tapped, setTapped] = useState<Area["id"] | null>(null);
  const picked = tapped ?? current.id;
  const { main } = useOrderedAreas();
  const leads = useAreaLeads();
  const today = format(new Date(), "EEE d MMM");
  const pairs = main.flatMap((area, i) => (i % 2 ? [] : [main.slice(i, i + 2)]));
  return (
    <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto [@media(max-height:44rem)]:gap-1.5">
      {pairs.map((pair, row) => (
        <ul
          key={pair[0].id}
          className="flex max-h-30 flex-1 shrink-0 basis-auto animate-[plate-in_.32s_var(--ease-plate)_backwards]"
          style={{ animationDelay: `${0.12 + row * 0.04}s` }}
        >
          {pair.map((area, i) => {
            const lead = leads[area.id];
            const isPicked = area.id === picked;
            const isSmall = !isPicked && pair.some((a) => a.id === picked);
            return (
              <li
                key={area.id}
                className="min-w-0 basis-0 transition-[flex-grow] duration-300 ease-(--ease-snap)"
                style={{ flexGrow: isPicked ? 1.7 : 1 }}
              >
                <Link
                  href={area.href}
                  replace
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    if (tapped) return;
                    setTapped(area.id);
                    setTimeout(() => onGo(area.href)(e), isPicked ? 0 : GROW_MS);
                  }}
                  aria-current={current.id === area.id ? "page" : undefined}
                  data-picked={isPicked}
                  className={cn(TILE, "[--cut:1.25rem]", i === 0 ? "slant" : "slant-start -ml-2.5 pl-7")}
                >
                  <area.icon aria-hidden="true" className="size-5.5 shrink-0 opacity-80" />
                  <span className="min-w-0">
                    <span className={cn("block origin-left text-[1.25rem] leading-tight font-bold tracking-[-0.035em] transition-transform duration-300 ease-(--ease-snap)", isPicked && "scale-110", isSmall && "scale-90")}>
                      {area.label}
                    </span>
                    <span className="line-clamp-2 pr-3 text-[0.875rem] leading-tight opacity-80">
                      {area.id === "home" ? today : lead && <><b className="tabular-nums">{lead.value}</b>{isPicked && ` ${lead.label}`}</>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
    </div>
  );
}

/** What the notch says: whose things the numbers count. */
const SHOWN: Record<ActiveContext, string> = { all: "Everything", personal: "Personal", work: "Work" };

/** Where to? Every area with its number, and the smaller places in one row at the bottom, near the thumb. */
export function AreaMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { more } = useOrderedAreas();
  const context = usePrefs((p) => p.activeContext).data ?? "all";
  const router = useRouter();
  const close = () => onOpenChange(false);
  // Areas replace each other like the tabs of a native bottom bar: Back never replays them. So the menu leaves the history
  // first, and the new area then takes the place of the page below it.
  const go: Go = (href) => (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    close();
    afterPops(() => router.replace(href));
  };
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent data-cy="area-menu" aria-describedby={undefined}>
        <ResponsiveDialogHeader lead={SHOWN[context]}><DialogTitle>Where to?</DialogTitle></ResponsiveDialogHeader>
        <nav aria-label="Areas" className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-5 pb-4">
          <MenuTiles onGo={go} />
          <ContextSegments className="mt-7 shrink-0" />
          <div className="mt-4 grid shrink-0 grid-cols-4">
            {more.map((area) => (
              <Link
                key={area.id}
                href={area.href}
                replace
                onClick={go(area.href)}
                className="flex h-16 flex-col items-center justify-center gap-1.5 text-[0.8125rem] font-semibold outline-none focus-visible:underline"
              >
                <area.icon aria-hidden="true" className="size-5.5" /> {area.label}
              </Link>
            ))}
          </div>
        </nav>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
