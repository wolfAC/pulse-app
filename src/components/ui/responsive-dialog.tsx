"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { ArrowLeft } from "lucide-react";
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
}

export function ResponsiveDialog({
  children,
  open,
  onOpenChange,
  preventDismiss,
  asPage = false,
  ...props
}: ResponsiveDialogProps) {
  const isMobile = useIsMobile() && !asPage;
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
        <Dialog open={internalOpen} onOpenChange={handleOpenChange} {...props}>
          {children}
        </Dialog>
      )}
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
  ...props
}: React.ComponentProps<typeof DialogHeader>) {
  const isMobile = React.useContext(ResponsiveDialogContext);
  const asPage = React.useContext(ResponsiveDialogPageContext);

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
        className={cn("px-4 pb-6 pt-2 flex flex-col gap-2 border-t", className)}
        {...props}
      />
    );
  }
  return <DialogFooter className={className} {...props} />;
}
