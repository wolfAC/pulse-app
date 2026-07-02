import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface Tab<T extends string> {
  value: T;
  label: ReactNode;
}

interface NavTabsProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  tabs: readonly Tab<T>[];
  fullWidthOnMobile?: boolean;
}

export function NavTabs<T extends string>({
  value,
  onValueChange,
  tabs,
  fullWidthOnMobile = true,
}: NavTabsProps<T>) {
  const isMobile = useIsMobile();

  return (
    <Tabs value={value} onValueChange={(v) => onValueChange(v as T)}>
      <TabsList
        className={cn(
          "h-9 bg-transparent p-0 gap-0",
          "border border-border rounded-md overflow-hidden",
          "isolate",
          fullWidthOnMobile && isMobile ? "w-full" : "",
        )}
      >
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.value}
            value={tab.value}
            className={cn(
              // Base layout
              "relative z-0 h-full px-3 py-0",
              "rounded-md",
              "border border-transparent",
              "text-muted-foreground",
              "bg-transparent",
              "shadow-none",

              // Smooth transition
              "transition-all duration-300 ease-in-out",

              // Animated active border
              "after:absolute after:inset-0",
              "after:rounded-md",
              "after:border after:border-primary",
              "after:opacity-0",
              "after:scale-95",
              "after:transition-all",
              "after:duration-300",
              "after:ease-out",
              "after:pointer-events-none",

              // Active state
              "data-[state=active]:z-10",
              "data-[state=active]:text-primary",
              "data-[state=active]:bg-primary/10!",
              "data-[state=active]:after:opacity-100",
              "data-[state=active]:after:scale-100",

              // Hover
              "hover:bg-muted/50",

              // Remove default focus flash
              "focus-visible:ring-0",
              "focus-visible:ring-offset-0",
            )}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
