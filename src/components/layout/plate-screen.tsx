"use client";

import { Plus } from "lucide-react";
import { Tabs } from "radix-ui";
import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode, type TouchEvent } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { Glider } from "@/components/ui/glider";
import { LastWords } from "@/components/ui/last-words";
import { cn } from "@/lib/utils";
import { emWidth } from "@/utils/fit-text";

/** The number that matters on a page, and what it says. */
export interface Lead {
  value: string;
  label: string;
  /** A hint beside the diagonal: what comes next, or what stands out. */
  note?: string;
  /** How far the line along the cut runs, 0 to 1. Without it the line is full. */
  progress?: number;
  /** Past its limit: the line turns orange. */
  over?: boolean;
}

export interface ScreenTab<T extends string> {
  value: T;
  label: string;
  dataCy?: string;
}

interface PlateScreenProps<T extends string> {
  /** Pages of areas with `lead: true` (navigation/constants/areas.ts) pass one, null while it loads. */
  lead?: Lead | null;
  /** Greeting in place of the page's name. */
  hello?: { title: string; sub: string };
  tabs?: readonly ScreenTab<T>[];
  value?: T;
  onValueChange?: (value: T) => void;
  /** What the notch says on a page without tabs. */
  heading?: string;
  /** The plus in the dock on phones, a button in the header on desktop. */
  add?: { label: string; onClick: () => void; disabled?: boolean; dataCy?: string };
  /** Icon buttons at the end of the tab row (a filter). */
  tools?: ReactNode;
  /** One column on desktop too: for one long list, or a chat. */
  single?: boolean;
  /** The page lays itself out and scrolls inside (chat). */
  fill?: boolean;
  children: ReactNode;
}

const never = () => () => {};
/** False while React takes over the server's HTML: portals may only start after that. */
const useHydrated = () => useSyncExternalStore(never, () => true, () => false);

/** Puts something into the shell around the page (app-shell.tsx). */
function InShell({ slot, children }: { slot: string; children: ReactNode }) {
  const target = useHydrated() ? document.getElementById(slot) : null;
  return target && createPortal(children, target);
}

const FOLD = 190;
const CSS_FOLDS = "(animation-timeline: --x) and (timeline-scope: --x)";

/** The frame of every page. See .claude/contexts/ui/plates.md. */
export function PlateScreen<T extends string>({
  lead, hello, tabs, value, onValueChange, heading, add, tools, single, fill, children,
}: PlateScreenProps<T>) {
  const body = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const active = tabs?.find((t) => t.value === value);

  // Folds the header where CSS scroll timelines are missing (Safari before 26).
  useEffect(() => {
    const el = body.current;
    const shell = el?.closest<HTMLElement>(".plate-shell");
    if (!el || !shell || CSS.supports(CSS_FOLDS)) return;
    const phone = window.matchMedia("(max-width: 47.99rem)");
    const range = shell.dataset.lead === "false" ? 68 : FOLD;
    const fold = () => shell.style.setProperty("--pk", phone.matches ? String(Math.min(1, el.scrollTop / range)) : "0");
    fold();
    el.addEventListener("scroll", fold, { passive: true });
    return () => {
      el.removeEventListener("scroll", fold);
      shell.style.removeProperty("--pk");
    };
  }, []);

  // A new tab starts at its top, with the header as folded as it was.
  useEffect(() => {
    if (body.current && body.current.scrollTop > FOLD) body.current.scrollTop = FOLD;
  }, [value]);

  const onTouchStart = (e: TouchEvent) => {
    const locked = (e.target as Element).closest("input, textarea, [role=slider], [data-swipe-lock]");
    touch.current = locked || e.touches.length > 1 ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (!touch.current || !tabs || !active) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 2) return;
    const next = tabs[tabs.indexOf(active) + (dx < 0 ? 1 : -1)];
    if (next) onValueChange?.(next.value);
  };

  const content = (
    <div key={value} className={cn("plate-in", fill ? "flex min-h-0 flex-1 flex-col" : !single && "lg:columns-2 lg:gap-11 lg:has-[>:only-child]:columns-1 lg:*:break-inside-avoid")}>
      {children}
    </div>
  );
  const notch = active?.label ?? heading;

  return (
    <>
      {hello && (
        <InShell slot="plate-hello">
          <p className="plate-hello"><b>{hello.title}</b><small>{hello.sub}</small></p>
        </InShell>
      )}
      {lead && (
        <InShell slot="plate-lead">
          {lead.note && <p className="plate-note"><LastWords>{lead.note}</LastWords></p>}
          <p className="plate-lead" key={lead.value} data-cy="page-lead" style={{ "--em": emWidth(lead.value) } as CSSProperties}>
            <strong>{lead.value}</strong> <span>{lead.label}</span>
          </p>
        </InShell>
      )}
      <InShell slot="plate-line">
        <div className="plate-line" data-over={lead?.over || undefined} data-none={lead?.progress === 0 || undefined} style={{ "--p": Math.min(1, Math.max(0, lead?.progress ?? 1)) } as CSSProperties} />
      </InShell>
      {add && (
        <>
          <InShell slot="plate-add">
            <button type="button" className="plate-dock-add" onClick={add.onClick} disabled={add.disabled} aria-label={add.label} data-cy={add.dataCy && `${add.dataCy}-fab-button`}>
              <Plus aria-hidden="true" className="size-7" strokeWidth={2.75} />
            </button>
          </InShell>
          <InShell slot="plate-actions">
            <Button onClick={add.onClick} disabled={add.disabled} icon={<Plus />} data-cy={add.dataCy && `${add.dataCy}-add-button`} className="max-md:hidden">
              {add.label}
            </Button>
          </InShell>
        </>
      )}
      <div ref={body} className={fill ? "plate-fill" : "plate-body"} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {(!fill || notch) && <p className="plate-notch" aria-hidden="true">{notch}</p>}
        {tabs ? (
          <Tabs.Root value={value} onValueChange={(v) => onValueChange?.(v as T)} className={cn(fill && "flex min-h-0 flex-1 flex-col")}>
            <div className="-mx-5 mb-3 flex min-h-12 shrink-0 items-center md:mx-0 md:mb-5">
              <Tabs.List className="no-scrollbar relative isolate flex flex-1 items-center overflow-x-auto px-2.5 md:px-0" data-swipe-lock data-cy="page-tabs">
                {tabs.map((t) => (
                  <Tabs.Trigger
                    key={t.value}
                    value={t.value}
                    data-cy={t.dataCy}
                    className={cn(
                      "flex h-12 shrink-0 items-center px-2.5 font-medium text-muted-foreground outline-none focus-visible:text-foreground focus-visible:underline",
                      // On phones the notch names the open tab, so its own button only stays for screen readers.
                      "max-md:data-[state=active]:sr-only",
                      // Every tab has the room of the slant, so the names keep their places when the marker moves.
                      "transition-colors duration-200 md:-mr-2 md:h-11 md:pr-6.5 md:pl-3 md:data-[state=active]:slant md:data-[state=active]:bg-primary md:data-[state=active]:text-primary-foreground",
                    )}
                  >
                    {t.label}
                  </Tabs.Trigger>
                ))}
                <Glider value={value} className="h-11 bg-primary [--cut:.9375rem] max-md:hidden" straight />
              </Tabs.List>
              {tools && <div className="flex shrink-0 items-center pr-2 md:-mr-2.75 md:pr-0">{tools}</div>}
            </div>
            <Tabs.Content value={value ?? ""} className={cn("outline-none", fill && "flex min-h-0 flex-1 flex-col")}>{content}</Tabs.Content>
          </Tabs.Root>
        ) : (
          <>
            {tools && <div className="-mr-2.75 mb-1.5 flex items-center justify-end">{tools}</div>}
            {content}
          </>
        )}
      </div>
    </>
  );
}
