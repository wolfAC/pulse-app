"use client";

import { AlignJustify, LayoutGrid, LayoutList, SlidersHorizontal, ZoomIn } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { SettingsSection } from "../settings-ui";
import type { UiScale } from "@/store/slices/app";

interface PreferencesSectionProps {
  uiScale: UiScale;
  onUiScaleChange: (scale: UiScale) => void;
  id?: string;
}

const UI_SCALE_OPTIONS = [
  {
    value: "minimal" as UiScale,
    label: "Minimal",
    description: "Maximum density, minimum spacing",
    icon: LayoutList,
    recommended: false,
  },
  {
    value: "compact" as UiScale,
    label: "Compact",
    description: "More content with reduced spacing",
    icon: AlignJustify,
    recommended: false,
  },
  {
    value: "comfortable" as UiScale,
    label: "Comfortable",
    description: "Balanced spacing and readability",
    icon: LayoutGrid,
    recommended: true,
  },
  {
    value: "large" as UiScale,
    label: "Large",
    description: "Improved readability and accessibility",
    icon: ZoomIn,
    recommended: false,
  },
] as const;

export function PreferencesSection({
  uiScale,
  onUiScaleChange,
  id,
}: PreferencesSectionProps) {
  return (
    <SettingsSection
      icon={SlidersHorizontal}
      title="Preferences"
      description="Customize content density and display"
      id={id}
    >
      <div className="space-y-2">
        {UI_SCALE_OPTIONS.map((option) => {
          const isActive = uiScale === option.value;
          const Icon = option.icon;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onUiScaleChange(option.value)}
              className={cn(
                "w-full flex items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors",
                isActive
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40 hover:bg-muted/30",
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5 shrink-0",
                  isActive ? "text-primary" : "text-muted-foreground",
                )}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "text-sm font-medium",
                      isActive && "text-primary",
                    )}
                  >
                    {option.label}
                  </span>
                  {option.recommended && (
                    <Badge
                      variant="secondary"
                      className="text-xs h-4 px-1.5 leading-none"
                    >
                      Default
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {option.description}
                </p>
              </div>
              <div
                className={cn(
                  "size-4 rounded-full border-2 shrink-0",
                  isActive
                    ? "border-primary bg-primary"
                    : "border-muted-foreground/40",
                )}
              />
            </button>
          );
        })}
      </div>
    </SettingsSection>
  );
}
