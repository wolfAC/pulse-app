"use client";

import { useId, useState } from "react";
import { ChevronDown, ChevronUp, CircleDollarSign, Monitor, Moon, Pin, Sun } from "lucide-react";


import { Switch } from "@/components/ui/switch";
import { SettingsSection, SettingsRow } from "../settings-ui";
import {
  BACKGROUND_TINTS,
  Theme,
  type BackgroundTint,
  type UiScale,
} from "@/lib/prefs/types";
import { currencies } from "@/features/finance/constants";
import { CURRENCY_ICONS } from "@/components/ui/currency-input";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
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
  { value: "minimal" as UiScale, label: "Minimal", description: "Maximum density, minimum spacing" },
  { value: "compact" as UiScale, label: "Compact", description: "More content with reduced spacing" },
  { value: "comfortable" as UiScale, label: "Comfortable", description: "Balanced spacing and readability (default)" },
  { value: "large" as UiScale, label: "Large", description: "Improved readability and accessibility" },
] as const;

type ColorContext = "all" | "work" | "personal";


// Each theme with its own icon.
const THEME_OPTIONS: PickerOption<string>[] = [
  { value: "light", label: "Light", icon: Sun, group: "Theme" },
  { value: "dark", label: "Dark", icon: Moon, group: "Theme" },
  { value: "system", label: "System", icon: Monitor, group: "Theme" },
];

// Each currency with its own symbol as the icon (a generic coin for the rest).
const CURRENCY_OPTIONS: PickerOption<string>[] = currencies.map((c) => ({
  value: c.value,
  // The icon already shows the symbol, so the name is enough ("Indian Rupee", not "Indian Rupee (₹)").
  label: c.label.replace(/\s*\(.*\)$/, ""),
  icon: CURRENCY_ICONS[c.value] ?? CircleDollarSign,
  group: "Currency",
}));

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
  const [navOrderOpen, setNavOrderOpen] = useState(false);
  const showLabelsId = useId();
  const themeId = useId();
  const currencyId = useId();

  const toggleContext = (ctx: ColorContext) =>
    setOpenContext((prev) => (prev === ctx ? null : ctx));

  const colorContextItems = [
    {
      key: "all" as ColorContext,
      label: "All",
      activeColor: primaryColor,
      onChange: onColorChange,
    },
    {
      key: "work" as ColorContext,
      label: "Work",
      activeColor: workColor,
      onChange: onWorkColorChange,
    },
    {
      key: "personal" as ColorContext,
      label: "Personal",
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

  const activeScale = UI_SCALE_OPTIONS.find((o) => o.value === uiScale);
  const swatchBase =
    "size-6 rounded-full relative shrink-0 transition-transform duration-130 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

  return (
    <SettingsSection
      title="Appearance"
      description="Theme, currency, colours, density and navigation"
      id={id}
    >
      <SettingsRow label="Theme" controlId={themeId}>
        <OptionPicker
          id={themeId}
          value={theme}
          onChange={(v) => onThemeChange(v as Theme)}
          options={THEME_OPTIONS}
          groups={["Theme"]}
          title="Theme"
          description="Light, dark, or follow your device."
          className="h-9 w-52"
        />
      </SettingsRow>

      <SettingsRow label="Currency" controlId={currencyId}>
        <OptionPicker
          id={currencyId}
          value={currency}
          onChange={onCurrencyChange}
          options={CURRENCY_OPTIONS}
          groups={["Currency"]}
          title="Currency"
          description="Amounts across the app use this currency."
          searchPlaceholder="Search currencies…"
          className="h-9 w-52"
        />
      </SettingsRow>

      {/* Accent colour: one quiet row per mode, the open one shows its swatches */}
      <div>
        <p className="text-sm font-medium">Accent colour</p>
        <p className="mt-0.5 text-xs text-muted-foreground">One colour for each mode</p>
        <div className="-mx-2 mt-2">
          {colorContextItems.map((item) => {
            const isOpen = openContext === item.key;
            return (
              <div key={item.key}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleContext(item.key)}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left transition-colors ease-ios hover:bg-foreground/4 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full ring-1 ring-foreground/10"
                    style={{ background: item.activeColor }}
                  />
                  <span className={cn("flex-1 text-sm", isOpen ? "font-medium text-foreground" : "text-muted-foreground")}>
                    {item.label}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-250 ease-ios", isOpen && "rotate-180")}
                  />
                </button>
                <div
                  className="grid overflow-hidden"
                  style={{
                    gridTemplateRows: isOpen ? "1fr" : "0fr",
                    transition: "grid-template-rows 280ms cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                >
                  <div className="overflow-hidden">
                    <div
                      className="flex flex-wrap gap-3 px-2 pb-3 pt-1"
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
                            className={cn(swatchBase, isActive ? "scale-110" : "hover:scale-120")}
                            style={{ backgroundColor: preset.ring }}
                          >
                            {isActive && (
                              <span className="pointer-events-none absolute -inset-0.75 rounded-full border-2 border-foreground/80" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <p className="text-sm font-medium">Background</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Tints the whole app. AMOLED is pure black in dark mode.
        </p>
        <div className="mt-3 flex flex-wrap gap-3" role="radiogroup" aria-label="Background color">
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
                className={cn(swatchBase, "ring-1 ring-foreground/10", isActive ? "scale-110" : "hover:scale-120")}
                style={{ backgroundColor: tint.swatch }}
              >
                {isActive && (
                  <span className="pointer-events-none absolute -inset-0.75 rounded-full border-2 border-foreground/80" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Display density: one compact segmented control */}
      <div>
        <p className="text-sm font-medium">Display density</p>
        <div
          className="mt-3 grid grid-cols-4 gap-1 rounded-xl bg-foreground/6 p-1"
          role="radiogroup"
          aria-label="Display density"
        >
          {UI_SCALE_OPTIONS.map((option) => {
            const isActive = uiScale === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isActive}
                title={option.description}
                onClick={() => onUiScaleChange(option.value)}
                className={cn(
                  "h-9 min-w-0 truncate rounded-lg px-0.5 text-[11px] font-medium sm:px-1 sm:text-xs transition-colors ease-ios focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-primary/18 text-primary-emphasis ring-1 ring-inset ring-primary/25 backdrop-blur-md dark:bg-primary/28"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        {activeScale && (
          <p className="mt-2 text-xs text-muted-foreground">{activeScale.description}</p>
        )}
      </div>

      <div className="lg:hidden">
        <SettingsRow
          label="Show labels"
          hint="Names under the mobile nav icons"
          controlId={showLabelsId}
        >
          <Switch
            id={showLabelsId}
            checked={navShowLabels}
            onCheckedChange={onNavShowLabelsChange}
          />
        </SettingsRow>
      </div>

      {/* Navigation order: tucked away until asked for */}
      <div>
        <button
          type="button"
          aria-expanded={navOrderOpen}
          onClick={() => setNavOrderOpen((open) => !open)}
          className="flex min-h-11 w-full items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <span>
            <span className="block text-sm font-medium">Navigation order</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              Reorder the sidebar and mobile bar
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-250 ease-ios", navOrderOpen && "rotate-180")}
          />
        </button>

        {navOrderOpen && (
          <div className="mt-2 space-y-0.5">
            {navOrderedItems.map((item, index) => {
              const Icon = item.icon;
              const isPinned = item.href === PINNED_HREF;
              return (
                <div
                  key={item.href}
                  className="flex min-h-10 items-center gap-3 rounded-lg px-2 hover:bg-foreground/4"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1 text-sm">{item.label}</span>
                  {isPinned ? (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Pin className="size-3" aria-hidden="true" />
                      <span className="text-xs">Pinned</span>
                    </div>
                  ) : (
                    <div className="flex">
                      <button
                        type="button"
                        onClick={() => moveNavItem(index, -1)}
                        disabled={index <= 1}
                        className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-25"
                        aria-label={`Move ${item.label} up`}
                      >
                        <ChevronUp className="size-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveNavItem(index, 1)}
                        disabled={index === navOrderedItems.length - 1}
                        className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-25"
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
        )}
      </div>
    </SettingsSection>
  );
}
