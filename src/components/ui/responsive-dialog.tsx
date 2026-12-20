"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { ArrowLeft, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerDescription,
} from "@/components/ui/drawer";

const ResponsiveDialogContext = React.createContext<boolean>(false);
const ResponsiveDialogPageContext = React.createContext<boolean>(false);
/** True when an `asPage` dialog renders inside the app shell's content area. */
const ResponsiveDialogIntegratedContext = React.createContext<boolean>(false);

/** Id of the app shell's content area (below the top navbar, beside the sidebar). */
const APP_CONTENT_ID = "app-content";

interface ResponsiveDialogProps extends React.ComponentProps<typeof Dialog> {
  children: React.ReactNode;
  /**
   * When true, blocks every dismiss-without-a-decision path: on desktop the
   * caller still needs to pass `onEscapeKeyDown`/`onPointerDownOutside`
   * (preventDefault) to `ResponsiveDialogContent` as before, but on mobile
   * those Radix-specific props don't cover vaul's own swipe-down/drag-to-close
   * gesture — this flag disables that gesture at the source by passing
   * `dismissible={false}` to vaul's `Drawer.Root`.
   *
   * Use for flows where dismissing mid-action would strand the user in a bad
   * state (e.g. an unresolved sync conflict). Defaults to `false` (vaul's own
   * default `dismissible` behavior), so existing callers are unaffected.
   */
  preventDismiss?: boolean;
  /**
   * Render as a full-screen page instead of a modal/bottom sheet: always the
   * plain dialog primitive (never the swipe-to-dismiss drawer), no dimmed
   * overlay, content fills the screen. Used by the add/edit forms. Defaults to
   * `false`, so every other dialog keeps its modal behavior.
   */
  asPage?: boolean;
  /**
   * With `asPage`, render inside the app shell's content area (top navbar
   * stays visible, plus the sidebar on desktop or the dock on phones, like any
   * other page) instead of covering the whole screen. Defaults to `false`.
   */
  integrated?: boolean;
}

export function ResponsiveDialog({
  children,
  open,
  onOpenChange,
  preventDismiss,
  asPage = false,
  integrated = false,
  ...props
}: ResponsiveDialogProps) {
  const isNarrow = useIsMobile();
  const isMobile = isNarrow && !asPage;
  const isIntegrated = asPage && integrated;

  // An integrated page owns the full height on phones, so hide the floating
  // dock while it is open (see `data-hide-dock` in globals.css).
  React.useEffect(() => {
    if (!isIntegrated || !open) return;
    document.documentElement.setAttribute("data-hide-dock", "");
    return () => document.documentElement.removeAttribute("data-hide-dock");
  }, [isIntegrated, open]);
  const [internalOpen, setInternalOpen] = React.useState(open);

  React.useEffect(() => {
    setInternalOpen(open);
  }, [open]);

  const handleOpenChange = (val: boolean) => {
    if (!val) {
      setInternalOpen(false);
      setTimeout(
        () => {
          onOpenChange?.(val);
        },
        isMobile ? 300 : 200,
      );
    } else {
      setInternalOpen(true);
      onOpenChange?.(val);
    }
  };

  return (
    <ResponsiveDialogContext.Provider value={isMobile}>
      <ResponsiveDialogPageContext.Provider value={asPage}>
      <ResponsiveDialogIntegratedContext.Provider value={isIntegrated}>
      {isMobile ? (
        <Drawer
          open={internalOpen}
          onOpenChange={handleOpenChange}
          dismissible={!preventDismiss}
          {...props}
        >
          {children}
        </Drawer>
      ) : (
        // Integrated pages are non-modal so the sidebar and navbar stay usable.
        <Dialog
          open={internalOpen}
          onOpenChange={handleOpenChange}
          modal={!isIntegrated}
          {...props}
        >
          {children}
        </Dialog>
      )}
      </ResponsiveDialogIntegratedContext.Provider>
      </ResponsiveDialogPageContext.Provider>
    </ResponsiveDialogContext.Provider>
  );
}

interface ResponsiveDialogContentProps extends React.ComponentProps<
  typeof DialogContent
> {
  children: React.ReactNode;
}

export function ResponsiveDialogContent({
  children,
  className,
  showCloseButton,
  ...props
}: ResponsiveDialogContentProps & { showCloseButton?: boolean }) {
  const isMobile = React.useContext(ResponsiveDialogContext);
  const asPage = React.useContext(ResponsiveDialogPageContext);
  const integrated = React.useContext(ResponsiveDialogIntegratedContext);
  const container =
    integrated && typeof document !== "undefined"
      ? document.getElementById(APP_CONTENT_ID)
      : null;

  if (asPage && container) {
    return (
      <DialogContent
        overlay={false}
        container={container}
        showCloseButton={false}
        // Fills the content area; the sidebar and navbar are not covered, and
        // clicking them navigates instead of dismissing the page.
        onInteractOutside={(e) => e.preventDefault()}
        className={cn(
          className,
          "absolute inset-0 top-0 left-0 z-10 flex h-full w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 shadow-none sm:max-w-none",
          "data-[state=open]:zoom-in-100 data-[state=closed]:zoom-out-100",
          "*:mx-auto *:w-full *:max-w-6xl",
          // Every integrated form shares the same gutters and footer: 16px
          // padding on phones, 24px on desktop; the primary button sits at the
          // right on desktop. (See .claude/contexts/ui/form-pages.md.)
          "max-md:*:data-[slot=dialog-footer]:px-4",
          "md:*:data-[slot=dialog-footer]:justify-end md:[&>[data-slot=dialog-footer]_button]:min-w-44 md:[&>[data-slot=dialog-footer]_button]:flex-none",
          // Phones: the dock is hidden, so only clear the home indicator.
          "max-md:pb-[env(safe-area-inset-bottom)]",
        )}
        {...props}
      >
        {children}
      </DialogContent>
    );
  }

  if (asPage) {
    return (
      <DialogContent
        overlay={false}
        // The page has its own header with a back button (ResponsiveDialogHeader).
        showCloseButton={false}
        // Page classes go last so they win over the modal sizing callers pass
        // (max-w-lg, h-[90vh], ...). Full screen on phones; a centered column
        // with side borders on wider screens.
        className={cn(
          className,
          "inset-0 top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 shadow-none sm:max-w-none",
          "pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]",
          "md:left-1/2 md:max-w-2xl md:-translate-x-1/2 md:border-x md:border-border",
          "data-[state=open]:zoom-in-100 data-[state=closed]:zoom-out-100 data-[state=open]:slide-in-from-right-8 data-[state=closed]:slide-out-to-right-8",
        )}
        {...props}
      >
        {children}
      </DialogContent>
    );
  }

  if (isMobile) {
    return (
      <DrawerContent
        className={cn("max-h-lvh overflow-hidden p-0", className)}
        {...props}
      >
        {children}
      </DrawerContent>
    );
  }

  return (
    <DialogContent
      className={cn("sm:max-w-lg", className)}
      showCloseButton={showCloseButton}
      {...props}
    >
      {children}
    </DialogContent>
  );
}

export function ResponsiveDialogHeader({
  className,
  actions,
  ...props
}: React.ComponentProps<typeof DialogHeader> & {
  /** Shown at the end of the title row of an integrated page; ignored elsewhere. */
  actions?: React.ReactNode;
}) {
  const isMobile = React.useContext(ResponsiveDialogContext);
  const asPage = React.useContext(ResponsiveDialogPageContext);
  const integrated = React.useContext(ResponsiveDialogIntegratedContext);

  if (asPage && integrated) {
    // Same title block as the list pages (see PageHeader). Wide screens get a back arrow at the start;
    // phones get a close (X) at the end instead, so the title starts at the left edge.
    return (
      <div className="flex shrink-0 items-start gap-3 px-4 pt-4 pb-4 md:px-6 md:pt-6">
        <DialogClose
          aria-label="Back"
          data-cy="dialog-back-button"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none max-md:hidden"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </DialogClose>
        <DialogHeader
          className="min-w-0 flex-1 gap-1 text-left **:data-[slot=dialog-description]:max-w-prose **:data-[slot=dialog-description]:text-sm md:**:data-[slot=dialog-description]:text-[0.9375rem] **:data-[slot=dialog-title]:text-[1.75rem] md:**:data-[slot=dialog-title]:text-3xl **:data-[slot=dialog-title]:leading-[1.15] **:data-[slot=dialog-title]:font-bold **:data-[slot=dialog-title]:tracking-tight"
          {...props}
        />
        {actions && <div className="shrink-0 self-center">{actions}</div>}
        <DialogClose
          aria-label="Close"
          data-cy="dialog-close-button"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:hidden"
        >
          <X aria-hidden="true" className="size-5" />
        </DialogClose>
      </div>
    );
  }

  if (asPage) {
    // Proper top bar: back arrow, then title + description. The status-bar
    // inset is already applied by the page container.
    return (
      <div className="flex shrink-0 items-center gap-1 border-b border-border px-2 py-2">
        <DialogClose
          aria-label="Back"
          data-cy="dialog-back-button"
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </DialogClose>
        <DialogHeader
          className={cn(
            "min-w-0 flex-1 gap-0 pr-3 text-left **:data-[slot=dialog-description]:truncate **:data-[slot=dialog-description]:text-xs **:data-[slot=dialog-title]:truncate **:data-[slot=dialog-title]:text-base",
          )}
          {...props}
        />
      </div>
    );
  }

  if (isMobile) {
    return (
      <DrawerHeader
        className={cn(
          "text-left group-data-[vaul-drawer-direction=bottom]/drawer-content:text-left group-data-[vaul-drawer-direction=top]/drawer-content:text-left px-4 pt-2 pb-0",
          className,
        )}
        {...props}
      />
    );
  }
  return <DialogHeader className={cn("text-left", className)} {...props} />;
}

export function ResponsiveDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogDescription>) {
  const isMobile = React.useContext(ResponsiveDialogContext);

  if (isMobile) {
    return <DrawerDescription className={className} {...props} />;
  }
  return <DialogDescription className={className} {...props} />;
}

export function ResponsiveDialogFooter({
  className,
  ...props
}: React.ComponentProps<typeof DialogFooter>) {
  const isMobile = React.useContext(ResponsiveDialogContext);

  if (isMobile) {
    return (
      <DrawerFooter
        className={cn("px-4 py-6 flex flex-col gap-2 border-t", className)}
        {...props}
      />
    );
  }
  return <DialogFooter className={className} {...props} />;
}
