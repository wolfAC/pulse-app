"use client";

import { LogOut, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import type { ActiveContext } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { useAuth } from "@/providers/AuthProvider";
import { orderNavItems } from "../constants";
import { AREAS, areaFor, type Area } from "../constants/areas";
import { useAreaLeads } from "../hooks/use-area-leads";

const CONTEXTS: { value: ActiveContext; label: string }[] = [
  { value: "all", label: "All" },
  { value: "personal", label: "Personal" },
  { value: "work", label: "Work" },
];
const LINK = "flex h-11 items-center gap-2 text-[0.9375rem] font-semibold outline-none focus-visible:underline";

/** Areas with a number of their own in the user's order, home first; then the rest. */
export function useOrderedAreas(): { main: Area[]; more: Area[] } {
  const order = usePrefs((p) => p.navItemOrder).data;
  const hrefs = orderNavItems(order).map((i) => i.href);
  const main = AREAS.filter((a) => a.lead).sort((a, b) => (a.id === "home" ? -1 : b.id === "home" ? 1 : hrefs.indexOf(a.href) - hrefs.indexOf(b.href)));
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

function MenuList({ onGo }: { onGo: () => void }) {
  const current = areaFor(usePathname());
  const { main } = useOrderedAreas();
  const leads = useAreaLeads();
  return (
    <ul className="grid gap-1.25">
      {main.map((area) => (
        <li key={area.id}>
          <Link
            href={area.href}
            // Areas replace each other like the tabs of a native bottom bar: Back never replays them.
            replace
            onClick={onGo}
            data-face="cut"
            aria-current={current.id === area.id ? "page" : undefined}
            className="flex h-13 [--bf:var(--tint)] [--bh:3.25rem] outline-none focus-visible:outline-2 focus-visible:outline-current aria-[current=page]:text-(--plate-navy) aria-[current=page]:[--bf:#fff]"
          >
            <span className="cut-l gap-3! text-[1.3125rem] font-bold tracking-[-0.03em]">
              <area.icon aria-hidden="true" className="size-5.5" /> {area.label}
            </span>
            <span className="cut-r w-39.5! justify-end pr-3.5 text-[1.375rem] font-bold tracking-[-0.04em] whitespace-nowrap">{leads[area.id]?.value}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Where to? Every area with its number, and the smaller places below. */
export function AreaMenu({ open, onOpenChange, onSearch }: { open: boolean; onOpenChange: (open: boolean) => void; onSearch: () => void }) {
  const { more } = useOrderedAreas();
  const close = () => onOpenChange(false);
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} plates="blue-navy">
      <ResponsiveDialogContent data-cy="area-menu" aria-describedby={undefined}>
        <ResponsiveDialogHeader><DialogTitle>Where to?</DialogTitle></ResponsiveDialogHeader>
        <nav aria-label="Areas" className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-6">
          <MenuList onGo={close} />
          <ContextSegments className="mt-3" />
          <div className="mt-3 grid grid-cols-3">
            {more.map((area) => (
              <Link key={area.id} href={area.href} replace onClick={close} className={LINK}>
                <area.icon aria-hidden="true" className="size-4.5" /> {area.label}
              </Link>
            ))}
            <button type="button" className={LINK} onClick={() => { close(); onSearch(); }}>
              <Search aria-hidden="true" className="size-4.5" /> Search
            </button>
            <SignOutButton />
          </div>
        </nav>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
