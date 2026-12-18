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
  /** Stretch the tabs to the width of the container (e.g. a two-way switch in a form). */
  fullWidth?: boolean;
}

export function NavTabs<T extends string>({
  value,
  onValueChange,
  tabs,
  fullWidthOnMobile = true,
  fullWidth = false,
}: NavTabsProps<T>) {
  const isMobile = useIsMobile();

  return (
    <Tabs
      value={value}
      onValueChange={(v) => onValueChange(v as T)}
      className={cn(fullWidth ? "w-full" : fullWidthOnMobile && isMobile && "min-w-0 flex-1")}
    >
      <TabsList
        className={cn(
          // Same height as the default Button (h-11), so tabs line up beside one.
          "h-11 gap-0.5 rounded-xl p-1",
          "bg-foreground/6 dark:bg-foreground/7",
          "isolate",
          fullWidth || (fullWidthOnMobile && isMobile) ? "w-full" : "",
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

              // Active state: primary-tinted glass, same as the nav bar
              "data-[state=active]:z-10",
              "data-[state=active]:text-primary-emphasis!",
              "data-[state=active]:font-semibold",
              "data-[state=active]:bg-primary/18!",
              "dark:data-[state=active]:bg-primary/28!",
              "data-[state=active]:backdrop-blur-md data-[state=active]:backdrop-saturate-150",
              "data-[state=active]:ring-1 data-[state=active]:ring-inset data-[state=active]:ring-primary/25",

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
