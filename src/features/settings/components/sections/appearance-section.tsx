"use client";

import { useId, useState } from "react";
import {
  AlignJustify,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Home,
  Layers,
  LayoutGrid,
  LayoutList,
  Palette,
  Pin,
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
import { Switch } from "@/components/ui/switch";
import { SettingsSection, SettingsRow } from "../settings-ui";
import {
  BACKGROUND_TINTS,
  Theme,
  type BackgroundTint,
  type UiScale,
} from "@/lib/prefs/types";
import { currencies } from "@/features/finance/constants";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/features/navigation/constants";

interface AppearanceSectionProps {
  theme: Theme;
  currency: string;
  primaryColor: string;
  backgroundTint: BackgroundTint;
  workColor: string;
  personalColor: string;
  uiScale: UiScale;
  navOrderedItems: NavItem[];
  navShowLabels: boolean;
  onThemeChange: (value: Theme) => void;
  onCurrencyChange: (value: string) => void;
  onColorChange: (value: string) => void;
  onBackgroundTintChange: (value: BackgroundTint) => void;
  onWorkColorChange: (value: string) => void;
  onPersonalColorChange: (value: string) => void;
  onUiScaleChange: (scale: UiScale) => void;
  onNavReorder: (hrefs: string[]) => void;
  onNavShowLabelsChange: (val: boolean) => void;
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

type ColorContext = "all" | "work" | "personal";

export function AppearanceSection({
  theme,
  currency,
  primaryColor,
  backgroundTint,
  workColor,
  personalColor,
  uiScale,
  navOrderedItems,
  navShowLabels,
  onThemeChange,
  onCurrencyChange,
  onColorChange,
  onBackgroundTintChange,
  onWorkColorChange,
  onPersonalColorChange,
  onUiScaleChange,
  onNavReorder,
  onNavShowLabelsChange,
  colorPresets,
  id,
}: AppearanceSectionProps) {
  const [openContext, setOpenContext] = useState<ColorContext | null>("work");
  const showLabelsId = useId();
  const themeId = useId();
  const currencyId = useId();

  const toggleContext = (ctx: ColorContext) =>
    setOpenContext((prev) => (prev === ctx ? null : ctx));

  const colorContextItems = [
    {
      key: "all" as ColorContext,
      label: "All",
      Icon: Layers,
      activeColor: primaryColor,
      onChange: onColorChange,
    },
    {
      key: "work" as ColorContext,
      label: "Work",
      Icon: Briefcase,
      activeColor: workColor,
      onChange: onWorkColorChange,
    },
    {
      key: "personal" as ColorContext,
      label: "Personal",
      Icon: Home,
      activeColor: personalColor,
      onChange: onPersonalColorChange,
    },
  ];

  const PINNED_HREF = "/";

  const moveNavItem = (index: number, direction: -1 | 1) => {
    const next = [...navOrderedItems];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    if (next[index].href === PINNED_HREF || next[target].href === PINNED_HREF)
      return;
    [next[index], next[target]] = [next[target], next[index]];
    onNavReorder(next.map((i) => i.href));
  };

  return (
    <SettingsSection
      icon={Palette}
      title="Appearance"
      description="Customize the look, feel, navigation and display density"
      id={id}
    >
      <SettingsRow label="Theme" hint="Select your preferred theme" controlId={themeId}>
        <Select value={theme} onValueChange={(v) => onThemeChange(v as Theme)}>
          <SelectTrigger id={themeId} className="w-37.5">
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

      <SettingsRow label="Currency" hint="Default currency for display" controlId={currencyId}>
        <Select value={currency} onValueChange={onCurrencyChange}>
          <SelectTrigger id={currencyId} className="w-45">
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
          <p className="text-xs text-muted-foreground mt-0.5">
            App accent colour per context
          </p>
        </div>

        <div className="rounded-xl overflow-hidden bg-foreground/[0.04]">
          {colorContextItems.map((item, idx) => {
            const isOpen = openContext === item.key;
            const { Icon } = item;
            return (
              <div
                key={item.key}
                className={cn("relative", idx > 0 && "border-t border-border")}
              >
                {/* Active accent bar */}
                <div
                  className={cn(
                    "absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full transition-opacity duration-200",
                    isOpen ? "opacity-100" : "opacity-0",
                  )}
                  style={{ background: item.activeColor }}
                />

                {/* Header */}
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleContext(item.key)}
                  className="w-full min-h-12 flex items-center gap-3 px-3.5 py-3 text-left hover:bg-foreground/[0.04] transition-colors ease-ios focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors duration-200",
                      isOpen ? "" : "text-muted-foreground",
                    )}
                    aria-hidden="true"
                    style={isOpen ? { color: item.activeColor } : {}}
                  />
                  <span
                    className={cn(
                      "text-sm font-medium flex-1 transition-colors duration-200",
                      isOpen ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {item.label}
                  </span>
                  <span
                    className="size-2.5 rounded-full shrink-0 ring-1 ring-foreground/10"
                    style={{ background: item.activeColor }}
                  />
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "size-4 text-muted-foreground transition-transform duration-250 ease-ios shrink-0",
                      isOpen && "rotate-180",
                    )}
                  />
                </button>

                {/* Animated body */}
                <div
                  className="grid overflow-hidden"
                  style={{
                    gridTemplateRows: isOpen ? "1fr" : "0fr",
                    transition:
                      "grid-template-rows 280ms cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                >
                  <div className="overflow-hidden">
                    <div className="px-3.5 pb-3.5 pt-1">
                      <div
                        className="flex flex-wrap gap-3"
                        role="radiogroup"
                        aria-label={`${item.label} accent color`}
                      >
                        {colorPresets.map((preset) => {
                          const isActive = item.activeColor === preset.value;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              title={preset.label}
                              aria-label={preset.label}
                              role="radio"
                              aria-checked={isActive}
                              onClick={() => item.onChange(preset.value)}
                              className={cn(
                                "size-6 rounded-full relative shrink-0 transition-transform duration-130 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                                isActive ? "scale-110" : "hover:scale-[1.2]",
                              )}
                              style={{ backgroundColor: preset.ring }}
                            >
                              {isActive && (
                                <span className="absolute -inset-0.75 rounded-full border-2 border-foreground/80 pointer-events-none" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Separator />

      <div className="space-y-3">
        <div>
          <Label>Background Color</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Tints the background, header, sidebar, cards and menus. AMOLED is pure black in dark mode
          </p>
        </div>
        <div
          className="flex flex-wrap gap-3"
          role="radiogroup"
          aria-label="Background color"
        >
          {BACKGROUND_TINTS.map((tint) => {
            const isActive = backgroundTint === tint.value;
            return (
              <button
                key={tint.value}
                type="button"
                title={tint.label}
                aria-label={tint.label}
                role="radio"
                aria-checked={isActive}
                data-cy={`background-tint-${tint.value}`}
                onClick={() => onBackgroundTintChange(tint.value)}
                className={cn(
                  "size-6 rounded-full relative shrink-0 ring-1 ring-foreground/10 transition-transform duration-130 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  isActive ? "scale-110" : "hover:scale-[1.2]",
                )}
                style={{ backgroundColor: tint.swatch }}
              >
                {isActive && (
                  <span className="absolute -inset-0.75 rounded-full border-2 border-foreground/80 pointer-events-none" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      <div className="space-y-3">
        <div>
          <Label>Display Density</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Customize content density and spacing
          </p>
        </div>
        <div
          className="rounded-xl overflow-hidden bg-foreground/[0.04]"
          role="radiogroup"
          aria-label="Display density"
        >
          {UI_SCALE_OPTIONS.map((option, idx) => {
            const isActive = uiScale === option.value;
            const Icon = option.icon;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => onUiScaleChange(option.value)}
                className={cn(
                  "relative w-full min-h-12 flex items-center gap-3 px-3.5 py-3 text-left hover:bg-foreground/[0.04] transition-colors ease-ios focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                  idx > 0 && "border-t border-border",
                )}
              >
                {/* Active accent bar */}
                <div
                  className={cn(
                    "absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full bg-primary transition-opacity duration-200",
                    isActive ? "opacity-100" : "opacity-0",
                  )}
                />
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "size-4 shrink-0 transition-colors duration-200",
                    isActive ? "text-primary-emphasis" : "text-muted-foreground",
                  )}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "text-sm font-medium transition-colors duration-200",
                        isActive
                          ? "text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {option.label}
                    </span>
                    {option.recommended && (
                      <Badge
                        variant="secondary"
                        className="text-[11px] h-4.5 px-2 leading-none"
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
                    "size-4 rounded-full border-2 shrink-0 transition-colors duration-200",
                    isActive
                      ? "border-primary bg-primary"
                      : "border-muted-foreground/30",
                  )}
                />
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      <div className="space-y-3">
        <div>
          <Label>Navigation</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Reorder items and toggle labels for mobile nav and sidebar
          </p>
        </div>

        <div className="lg:hidden">
          <SettingsRow
            label="Show Labels"
            hint="Display item names below icons in the mobile nav bar"
            controlId={showLabelsId}
          >
            <Switch
              id={showLabelsId}
              checked={navShowLabels}
              onCheckedChange={onNavShowLabelsChange}
            />
          </SettingsRow>
        </div>

        <div className="space-y-1.5">
          {navOrderedItems.map((item, index) => {
            const Icon = item.icon;
            const isPinned = item.href === PINNED_HREF;
            return (
              <div
                key={item.href}
                className="flex min-h-12 items-center gap-3 rounded-xl bg-foreground/[0.04] px-3.5 py-1.5"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="flex-1 text-sm font-medium">{item.label}</span>
                {isPinned ? (
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Pin className="size-3" aria-hidden="true" />
                    <span className="text-xs">Pinned</span>
                  </div>
                ) : (
                  <div className="flex gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveNavItem(index, -1)}
                      disabled={index <= 1}
                      className="size-9 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                      aria-label={`Move ${item.label} up`}
                    >
                      <ChevronUp className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveNavItem(index, 1)}
                      disabled={index === navOrderedItems.length - 1}
                      className="size-9 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                      aria-label={`Move ${item.label} down`}
                    >
                      <ChevronDown className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </SettingsSection>
  );
}
