"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Dialog,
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

interface ResponsiveDialogProps extends React.ComponentProps<typeof Dialog> {
  children: React.ReactNode;
}

export function ResponsiveDialog({
  children,
  open,
  onOpenChange,
  ...props
}: ResponsiveDialogProps) {
  const isMobile = useIsMobile();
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
      {isMobile ? (
        <Drawer open={internalOpen} onOpenChange={handleOpenChange} {...props}>
          {children}
        </Drawer>
      ) : (
        <Dialog open={internalOpen} onOpenChange={handleOpenChange} {...props}>
          {children}
        </Dialog>
      )}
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

  if (isMobile) {
    return (
      <DrawerHeader
        className={cn("text-left px-4 pt-2 pb-0", className)}
        {...props}
      />
    );
  }
  return <DialogHeader className={className} {...props} />;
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
