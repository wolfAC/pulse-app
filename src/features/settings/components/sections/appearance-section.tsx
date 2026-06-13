import {
  AlignJustify,
  LayoutGrid,
  LayoutList,
  Palette,
  ZoomIn,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { SettingsSection, SettingsRow } from "../settings-ui";
import { Theme, type UiScale } from "@/store/slices/app";
import { currencies } from "@/features/finance/constants";
import { cn } from "@/lib/utils";

interface AppearanceSectionProps {
  theme: Theme;
  currency: string;
  primaryColor: string;
  uiScale: UiScale;
  onThemeChange: (value: Theme) => void;
  onCurrencyChange: (value: string) => void;
  onColorChange: (value: string) => void;
  onUiScaleChange: (scale: UiScale) => void;
  colorPresets: { label: string; value: string; ring: string }[];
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

export function AppearanceSection({
  theme,
  currency,
  primaryColor,
  uiScale,
  onThemeChange,
  onCurrencyChange,
  onColorChange,
  onUiScaleChange,
  colorPresets,
  id,
}: AppearanceSectionProps) {
  return (
    <SettingsSection
      icon={Palette}
      title="Appearance"
      description="Customize the look, feel and display density"
      id={id}
    >
      <SettingsRow label="Theme" hint="Select your preferred theme">
        <Select value={theme} onValueChange={(v) => onThemeChange(v as Theme)}>
          <SelectTrigger className="w-37.5">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="light">Light</SelectItem>
            <SelectItem value="dark">Dark</SelectItem>
            <SelectItem value="system">System</SelectItem>
          </SelectContent>
        </Select>
      </SettingsRow>

      <Separator />

      <SettingsRow label="Currency" hint="Default currency for display">
        <Select value={currency} onValueChange={onCurrencyChange}>
          <SelectTrigger className="w-45">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {currencies.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingsRow>

      <Separator />

      <div className="space-y-3">
        <div>
          <Label>Primary Color</Label>
          <p className="text-sm text-muted-foreground mt-0.5">
            Accent colour used across the app
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {colorPresets.map((preset) => {
            const isActive = primaryColor === preset.value;
            return (
              <button
                key={preset.label}
                type="button"
                title={preset.label}
                onClick={() => onColorChange(preset.value)}
                className="group relative size-8 rounded-full transition-transform hover:scale-110 focus:outline-none"
                style={{ backgroundColor: preset.ring }}
              >
                {isActive && (
                  <span className="absolute inset-0 rounded-full ring-2 ring-white ring-offset-2 ring-offset-background" />
                )}
                <span className="sr-only">{preset.label}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Current:{" "}
          <span className="font-medium text-foreground">
            {colorPresets.find((p) => p.value === primaryColor)?.label ??
              "Custom"}
          </span>
        </p>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label>Display Density</Label>
        <p className="text-sm text-muted-foreground">
          Customize content density and spacing
        </p>
        <div className="space-y-2 pt-1">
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
      </div>
    </SettingsSection>
  );
}
