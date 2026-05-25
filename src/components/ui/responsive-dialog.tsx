"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { DialogContent } from "@/components/ui/dialog";

interface ResponsiveDialogContentProps extends React.ComponentProps<typeof DialogContent> {
  children: React.ReactNode;
}

export function ResponsiveDialogContent({
  children,
  className,
  ...props
}: ResponsiveDialogContentProps) {
  const isMobile = useIsMobile();

  return (
    <DialogContent
      className={cn(
        "transition-all duration-300 ease-in-out",
        isMobile
          ? "fixed bottom-0 left-0 right-0 top-auto translate-x-0 translate-y-0 rounded-t-2xl max-h-[85dvh] overflow-y-auto p-0"
          : "sm:max-w-lg", // Default desktop max-width if not overridden
        className
      )}
      {...props}
    >
      {isMobile && (
        <div className="w-10 h-1 bg-muted-foreground/30 mx-auto mt-3 mb-1 rounded-full shrink-0" />
      )}
      {children}
    </DialogContent>
  );
}
