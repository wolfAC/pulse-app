"use client";

import { X } from "lucide-react";
import * as React from "react";

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Upper and lower plate. */
export type PlatePair = "blue-pale" | "navy-pale" | "pale-navy" | "blue-navy";

// Full class names, so that Tailwind finds them.
const TONES: Record<PlatePair, { upper: string; lower: string }> = {
  "blue-pale": { upper: "on-blue", lower: "on-pale" },
  "navy-pale": { upper: "on-navy", lower: "on-pale" },
  "pale-navy": { upper: "on-pale", lower: "on-navy" },
  "blue-navy": { upper: "on-blue", lower: "on-navy" },
};

/** `ask` is a yes or no: more than half the screen for the question. */
type Kind = "form" | "ask" | "show";

const PopContext = React.createContext<{ plates: PlatePair; kind: Kind; preventDismiss: boolean }>({ plates: "navy-pale", kind: "show", preventDismiss: false });

interface ResponsiveDialogProps extends React.ComponentProps<typeof Dialog> {
  children: React.ReactNode;
  /** No way out without a decision (an unresolved sync conflict, for example). */
  preventDismiss?: boolean;
  /** An add or edit form. */
  asPage?: boolean;
  /** A yes or no question. */
  ask?: boolean;
  plates?: PlatePair;
}

/** Time for the plates to part before the page behind takes over (plates.css). */
const CLOSE_MS = 300;

/**
 * Every pop-up of the app: two plates that close over the page, full screen on phones and a column at the right on
 * desktop. The title stands on the upper plate as a question, the rest on the lower one.
 */
export function ResponsiveDialog({ children, open, onOpenChange, preventDismiss = false, asPage = false, ask = false, plates, ...props }: ResponsiveDialogProps) {
  const [internalOpen, setInternalOpen] = React.useState(open);
  React.useEffect(() => {
    setInternalOpen(open);
  }, [open]);

  const handleOpenChange = (next: boolean) => {
    if (!next && preventDismiss) return;
    setInternalOpen(next);
    if (next) onOpenChange?.(next);
    else setTimeout(() => onOpenChange?.(next), CLOSE_MS);
  };

  const kind: Kind = ask ? "ask" : asPage ? "form" : "show";
  const pair = plates ?? (ask ? "pale-navy" : asPage ? "blue-pale" : "navy-pale");
  const context = React.useMemo(() => ({ plates: pair, kind, preventDismiss }), [pair, kind, preventDismiss]);

  return (
    <PopContext.Provider value={context}>
      <Dialog open={internalOpen} onOpenChange={handleOpenChange} {...props}>
        {children}
      </Dialog>
    </PopContext.Provider>
  );
}

function CloseX() {
  return (
    <DialogClose
      aria-label="Close"
      data-cy="dialog-close-button"
      className="plate-pop-x grid size-11 cursor-pointer place-items-center outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current"
    >
      <X aria-hidden="true" className="size-6" />
    </DialogClose>
  );
}

export function ResponsiveDialogContent({ children, className, ...props }: React.ComponentProps<typeof DialogContent>) {
  const { plates, kind } = React.useContext(PopContext);
  return (
    <DialogContent data-kind={kind} className={cn(TONES[plates].lower, className)} {...props}>
      {children}
    </DialogContent>
  );
}

const isDescription = (node: React.ReactNode) =>
  React.isValidElement(node) && (node.type === ResponsiveDialogDescription || node.type === DialogDescription);

/** Draws both plates. A description goes to the lower one; forms keep it for screen readers only. */
export function ResponsiveDialogHeader({ className, actions, lead, children, ...props }: React.ComponentProps<typeof DialogHeader> & {
  /** Shown at the top left, across from the close button. */
  actions?: React.ReactNode;
  /** Looks like a page: the cut at the same height, a big one-word title and the description on one line (about 32 letters) below it. */
  lead?: boolean;
}) {
  const { plates, kind, preventDismiss } = React.useContext(PopContext);
  const parts = React.Children.toArray(children);
  const description = parts.find(isDescription);
  return (
    <>
      <div className="plate-pop-up">
        <div data-lead={lead || undefined} data-actions={!!actions || undefined} className={cn("plate-pop-top plate", TONES[plates].upper)}>
          {actions && <div className="absolute top-[calc(env(safe-area-inset-top)+0.125rem)] left-3 flex h-11 items-center">{actions}</div>}
          <DialogHeader className={className} {...props}>{lead ? parts : parts.filter((p) => p !== description)}</DialogHeader>
          {!preventDismiss && <CloseX />}
        </div>
        <div className="plate-pop-back" />
        <div className="plate-line" style={{ "--p": 1 } as React.CSSProperties} />
      </div>
      {!lead && description && <div className={kind === "form" ? "sr-only" : cn("shrink-0 px-5 pb-4 text-muted-foreground", kind === "ask" ? "text-xl leading-snug text-foreground" : "text-base")}>{description}</div>}
    </>
  );
}

export function ResponsiveDialogDescription(props: React.ComponentProps<typeof DialogDescription>) {
  return <DialogDescription {...props} />;
}

export function ResponsiveDialogFooter({ className, ...props }: React.ComponentProps<typeof DialogFooter>) {
  return <DialogFooter className={cn("mt-auto shrink-0", className)} {...props} />;
}
