"use client";

import { X } from "lucide-react";
import * as React from "react";

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { LastWords } from "@/components/ui/last-words";
import { cn } from "@/lib/utils";

/** `ask` is a yes or no: more than half the screen for the question. */
type Kind = "form" | "ask" | "show";

const PopContext = React.createContext<{ kind: Kind; preventDismiss: boolean }>({ kind: "show", preventDismiss: false });

interface ResponsiveDialogProps extends React.ComponentProps<typeof Dialog> {
  children: React.ReactNode;
  /** No way out without a decision (an unresolved sync conflict, for example). */
  preventDismiss?: boolean;
  /** An add or edit form. */
  asPage?: boolean;
  /** A yes or no question. */
  ask?: boolean;
}

/** Time for the plates to part before the page behind takes over (plates.css). */
const CLOSE_MS = 300;

/**
 * Every pop-up of the app: two plates that close over the page, full screen on phones and a column at the right on
 * desktop. The title stands on the upper plate as a question, the rest on the lower one.
 */
export function ResponsiveDialog({ children, open, onOpenChange, preventDismiss = false, asPage = false, ask = false, ...props }: ResponsiveDialogProps) {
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
  const context = React.useMemo(() => ({ kind, preventDismiss }), [kind, preventDismiss]);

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
  const { kind } = React.useContext(PopContext);
  return (
    <DialogContent data-kind={kind} className={cn("on-pale", className)} {...props}>
      {children}
    </DialogContent>
  );
}

const isDescription = (node: React.ReactNode) =>
  React.isValidElement(node) && (node.type === ResponsiveDialogDescription || node.type === DialogDescription);

/** What fits beside the diagonal, in letters. */
const HINT_MAX = 45;
const textOf = (node: React.ReactNode): string =>
  typeof node === "string" || typeof node === "number" ? String(node)
    : Array.isArray(node) ? node.map(textOf).join("")
      : React.isValidElement<{ children?: React.ReactNode }>(node) ? textOf(node.props.children) : "";

/**
 * Draws both plates: the title at the top left, the description at the lower right, along the diagonal. One that is too long
 * for that goes to the lower plate; forms then keep it for screen readers only.
 */
export function ResponsiveDialogHeader({ className, actions, lead, children, ...props }: React.ComponentProps<typeof DialogHeader> & {
  /** Shown at the top left, across from the close button. */
  actions?: React.ReactNode;
  /** Looks like a page without a number (Alerts): its low header and this word in the notch. */
  lead?: string;
}) {
  const { kind, preventDismiss } = React.useContext(PopContext);
  const parts = React.Children.toArray(children);
  const description = parts.find(isDescription);
  const hidden = React.isValidElement<{ className?: string }>(description) && !!description.props.className?.includes("sr-only");
  const text = textOf(description).trim();
  const hint = !hidden && text.length > 0 && text.length <= HINT_MAX;
  return (
    <>
      <div className="plate-pop-up">
        <div data-lead={lead ? "" : undefined} data-actions={!!actions || undefined} className="plate-pop-top plate on-blue">
          {actions && <div className="absolute top-[calc(env(safe-area-inset-top)+0.125rem)] left-3 flex h-11 items-center">{actions}</div>}
          <DialogHeader className={className} {...props}>{parts.filter((p) => p !== description)}</DialogHeader>
          {hint && <div className="plate-pop-hint">{React.cloneElement(description as React.ReactElement<{ children?: React.ReactNode }>, undefined, <LastWords>{text}</LastWords>)}</div>}
          {!preventDismiss && <CloseX />}
        </div>
        <div className="plate-pop-back" />
        <div className="plate-line" style={{ "--p": 1 } as React.CSSProperties} />
        {lead && <p className="plate-pop-notch" aria-hidden="true">{lead}</p>}
      </div>
      {!hint && description && <div className={kind === "form" ? "sr-only" : cn("shrink-0 px-5 pb-4 text-muted-foreground", kind === "ask" ? "text-xl leading-snug text-foreground" : "text-base")}>{description}</div>}
    </>
  );
}

export function ResponsiveDialogDescription(props: React.ComponentProps<typeof DialogDescription>) {
  return <DialogDescription {...props} />;
}

export function ResponsiveDialogFooter({ className, ...props }: React.ComponentProps<typeof DialogFooter>) {
  return <DialogFooter className={cn("mt-auto shrink-0", className)} {...props} />;
}
