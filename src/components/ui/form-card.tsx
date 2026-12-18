import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A group of related fields on an add/edit page: a soft card with the inputs
 * sitting on the page background. See .claude/contexts/ui/form-pages.md.
 */
function FormCard({
  title,
  className,
  children,
  ...props
}: React.ComponentProps<"section"> & { title?: string }) {
  return (
    <section
      data-slot="form-card"
      className={cn(
        "space-y-4 rounded-xl bg-foreground/4 p-4",
        // Every control in a card shares one background (inputs, selects, dates).
        "[&_[data-slot=input]]:bg-background [&_[data-slot=textarea]]:bg-background [&_[data-slot=select-trigger]]:bg-background [&_[data-slot=date-trigger]]:bg-background",
        // Field labels sit a step below the card title: smaller, muted.
        "[&_[data-slot=label]]:text-[0.8125rem] [&_[data-slot=label]]:font-medium [&_[data-slot=label]]:text-muted-foreground",
        className,
      )}
      {...props}
    >
      {title && (
        // The card's heading: larger and bolder than the field labels, with an accent
        // mark and a rule under it, so the card reads as a group of fields.
        // Sticky: it stays pinned at the top of the scrolling page while the card's fields scroll under it.
        <div
          data-slot="form-card-title"
          className="sticky top-(--fc-top,0px) z-10 -mx-4 -mt-4 flex items-center gap-2.5 border-b border-border/60 bg-background px-4 pt-4 pb-3 before:pointer-events-none before:absolute before:inset-0 before:rounded-t-xl before:bg-foreground/4"
        >
          <span aria-hidden="true" className="relative h-4 w-1 rounded-full bg-primary" />
          <h3 className="relative text-base font-semibold leading-tight tracking-tight">{title}</h3>
        </div>
      )}
      {children}
    </section>
  );
}

/** Cards side by side on wide screens, stacked on phones. */
function FormColumns({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="form-columns"
      className={cn(
        "space-y-4 lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-4 lg:space-y-0",
        className,
      )}
      {...props}
    />
  );
}

export { FormCard, FormColumns };
