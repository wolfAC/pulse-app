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
    <Tabs
      value={value}
      onValueChange={(v) => onValueChange(v as T)}
      className={cn(fullWidthOnMobile && isMobile && "min-w-0 flex-1")}
    >
      <TabsList
        className={cn(
          "h-10 gap-0.5 rounded-xl p-1",
          "bg-foreground/[0.06] dark:bg-foreground/[0.07]",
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
              "relative z-0 h-full px-2 py-0 sm:px-3.5",
              "rounded-lg",
              "border-0",
              "text-muted-foreground font-medium",
              "bg-transparent",
              "shadow-none",

              // Smooth transition
              "transition-[color,background-color,box-shadow] duration-200 ease-ios",

              // Active state: raised segment
              "data-[state=active]:z-10",
              "data-[state=active]:text-foreground!",
              "data-[state=active]:font-semibold",
              "data-[state=active]:bg-card!",
              "dark:data-[state=active]:bg-foreground/[0.12]!",
              "data-[state=active]:shadow-[0_1px_2px_oklch(0_0_0/0.12),0_2px_8px_-2px_oklch(0_0_0/0.12)]!",

              // Hover
              "hover:text-foreground",

              // Keyboard focus stays visible
              "focus-visible:ring-2",
              "focus-visible:ring-ring",
            )}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
