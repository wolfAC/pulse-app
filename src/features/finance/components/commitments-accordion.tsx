"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import { Accordion as AccordionPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconTile, type Tone } from "./commitments-ui";

/**
 * The Commitments tab as a single-open accordion. The open section takes the screen and scrolls
 * inside itself; every other section shrinks to one header row with a line that says where it
 * stands, so the whole tab can be read without opening anything. At most one section is open.
 */
export function CommitmentsAccordion({
  value,
  onValueChange,
  children,
}: {
  /** The open section's id, or "" when all are closed. */
  value: string;
  onValueChange: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <AccordionPrimitive.Root
      type="single"
      collapsible
      value={value}
      // "" means everything is closed.
      onValueChange={onValueChange}
      className="flex h-full min-h-0 flex-col gap-2"
      data-cy="recurring-section"
    >
      {children}
    </AccordionPrimitive.Root>
  );
}

interface AccordionSectionProps {
  id: string;
  title: string;
  /** One line shown under the title, also when the section is closed. */
  summary: string;
  summaryCy?: string;
  /** Colour the summary for something that needs attention. */
  summaryTone?: "default" | "warning" | "danger";
  icon: LucideIcon;
  tone?: Tone;
  /** A small count or status shown before the chevron. */
  badge?: ReactNode;
  /** The section's add control (an icon button, 36px), kept in the header so it works while closed. */
  action?: ReactNode;
  dataCy?: string;
  children: ReactNode;
}

const SUMMARY_TONE = {
  default: "text-muted-foreground",
  warning: "text-warning",
  danger: "text-destructive",
} as const;

export function AccordionSection({
  id,
  title,
  summary,
  summaryCy,
  summaryTone = "default",
  icon,
  tone = "primary",
  badge,
  action,
  dataCy,
  children,
}: AccordionSectionProps) {
  return (
    <AccordionPrimitive.Item
      value={id}
      data-cy={dataCy}
      data-section={id}
      // The open item grows to fill what the closed rows leave; closed ones keep their own height.
      className="group/acc flex min-h-0 shrink-0 flex-col data-[state=open]:flex-1"
    >
      <AccordionPrimitive.Header asChild>
        <h2 className="relative flex">
          <AccordionPrimitive.Trigger
            data-cy={`acc-trigger-${id}`}
            className={cn(
              "flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-card/60 px-3.5 py-2.5 text-left shadow-surface transition-colors",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              "group-data-[state=open]/acc:border-primary/30 group-data-[state=open]/acc:bg-primary/8",
              "not-group-data-[state=open]/acc:hover:bg-card/90 motion-reduce:transition-none",
            )}
          >
            <IconTile icon={icon} tone={tone} className="size-9" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold tracking-tight">{title}</span>
              <span className={cn("mt-0.5 block truncate text-xs tabular-nums", SUMMARY_TONE[summaryTone])} data-cy={summaryCy}>
                {summary}
              </span>
            </span>
            {/* Room for the action, which sits above the row (a button cannot contain a button). */}
            {action ? <span aria-hidden="true" className="size-9 shrink-0" /> : null}
            {badge}
            <ChevronDown
              aria-hidden="true"
              className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]/acc:rotate-180 motion-reduce:transition-none"
            />
          </AccordionPrimitive.Trigger>
          {action ? <div className="absolute inset-y-0 right-11.5 flex items-center">{action}</div> : null}
        </h2>
      </AccordionPrimitive.Header>
      {/* Kept mounted while closed (hidden), so its data stays live and nothing reloads when it opens. */}
      <AccordionPrimitive.Content
        forceMount
        data-slot="commitments-panel"
        data-section={id}
        className={cn(
          "min-h-0 flex-1 overflow-y-auto no-scrollbar",
          // A soft edge where the content runs under the next row, instead of a hard crop.
          "mask-[linear-gradient(to_bottom,black_calc(100%-1.25rem),transparent)]",
          "data-[state=closed]:hidden data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-200 motion-reduce:animate-none",
        )}
      >
        {/* A column as tall as the panel, so an empty state can stretch to fill it. */}
        <div className="flex min-h-full flex-col gap-4 pt-3 pb-4">{children}</div>
      </AccordionPrimitive.Content>
    </AccordionPrimitive.Item>
  );
}
