"use client";

import { ChevronDown, ChevronUp, CircleDollarSign } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { CURRENCY_ICONS } from "@/components/ui/currency-input";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { Block, Row } from "@/components/ui/plate-parts";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import { currencies } from "@/features/finance/constants";
import type { NavItem } from "@/features/navigation/constants";
import { BACKGROUND_TINTS, type BackgroundTint, type Prefs, type Theme, type UiScale } from "@/lib/prefs/types";
import { cn } from "@/lib/utils";
import { LinkRow } from "../settings-ui";

interface AppearanceSectionProps {
  theme: Theme;
  currency: string;
  activeContext: Prefs["activeContext"];
  primaryColor: string;
  backgroundTint: BackgroundTint;
  workColor: string;
  personalColor: string;
  uiScale: UiScale;
  navOrderedItems: NavItem[];
  onThemeChange: (value: Theme) => void;
  onCurrencyChange: (value: string) => void;
  onContextChange: (value: Prefs["activeContext"]) => void;
  onColorChange: (value: string) => void;
  onBackgroundTintChange: (value: BackgroundTint) => void;
  onWorkColorChange: (value: string) => void;
  onPersonalColorChange: (value: string) => void;
  onUiScaleChange: (scale: UiScale) => void;
  onNavReorder: (hrefs: string[]) => void;
  colorPresets: { label: string; value: string; ring: string }[];
  className?: string;
}

const THEMES: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];
const SIZES: { value: UiScale; label: string }[] = [
  { value: "minimal", label: "Minimal" },
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
  { value: "large", label: "Large" },
];
const CONTEXTS: { value: Prefs["activeContext"]; label: string }[] = [
  { value: "all", label: "All" },
  { value: "work", label: "Work" },
  { value: "personal", label: "Personal" },
];
// Each currency with its own symbol as the icon (a generic coin for the rest).
const CURRENCY_OPTIONS: PickerOption<string>[] = currencies.map((c) => ({
  value: c.value,
  // The icon already shows the symbol, so the name is enough ("Indian Rupee", not "Indian Rupee (₹)").
  label: c.label.replace(/\s*\(.*\)$/, ""),
  icon: CURRENCY_ICONS[c.value] ?? CircleDollarSign,
  group: "Currency",
}));
const PINNED_HREF = "/";

const swatch = "size-9 shrink-0 cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2 aria-checked:outline-3 aria-checked:outline-foreground";
const field = "mb-1.5 text-[0.9375rem] font-semibold";

export function AppearanceSection({
  theme, currency, activeContext, primaryColor, backgroundTint, workColor, personalColor, uiScale, navOrderedItems,
  onThemeChange, onCurrencyChange, onContextChange, onColorChange, onBackgroundTintChange, onWorkColorChange,
  onPersonalColorChange, onUiScaleChange, onNavReorder, colorPresets, className,
}: AppearanceSectionProps) {
  const [open, setOpen] = useState<"colour" | "background" | "order" | null>(null);
  const onOpenChange = (next: boolean) => !next && setOpen(null);

  const colours = [
    { label: "All", value: primaryColor, onChange: onColorChange },
    { label: "Work", value: workColor, onChange: onWorkColorChange },
    { label: "Personal", value: personalColor, onChange: onPersonalColorChange },
  ];

  const moveNavItem = (index: number, direction: -1 | 1) => {
    const next = [...navOrderedItems];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    if (next[index].href === PINNED_HREF || next[target].href === PINNED_HREF) return;
    [next[index], next[target]] = [next[target], next[index]];
    onNavReorder(next.map((i) => i.href));
  };

  return (
    <Block title="Appearance" id="appearance" className={className}>
      <div className="pt-1">
        <p className={field}>Theme</p>
        <Segments label="Theme" dataCy="theme" value={theme} onValueChange={onThemeChange} options={THEMES} />
      </div>
      <div className="pt-4">
        <p className={field}>Size</p>
        <Segments label="Display density" dataCy="ui-scale" value={uiScale} onValueChange={onUiScaleChange} options={SIZES} className="*:px-0 *:text-[0.8125rem] *:[[value=comfortable]]:flex-[1.45]" />
      </div>
      <div className="pt-4">
        <p className={field}>Show</p>
        <Segments label="Show" dataCy="context" value={activeContext} onValueChange={onContextChange} options={CONTEXTS} />
      </div>

      <Row
        title="Currency"
        className="mt-1.5"
        end={
          <OptionPicker
            dataCy="settings-currency"
            value={currency}
            onChange={onCurrencyChange}
            options={CURRENCY_OPTIONS}
            groups={["Currency"]}
            title="Currency"
            description="Amounts across the app use this currency."
            searchPlaceholder="Search currencies…"
            className="h-11 w-auto max-w-52 rounded-none border-0 bg-transparent px-0 text-right text-[0.9375rem] text-muted-foreground md:text-[0.9375rem] dark:bg-transparent"
          />
        }
      />
      <LinkRow
        title="Accent colour"
        openCy="settings-colour"
        onOpen={() => setOpen("colour")}
        value={
          <span className="flex gap-1" aria-hidden="true">
            {colours.map((c) => <span key={c.label} className="size-4" style={{ background: c.value }} />)}
          </span>
        }
      />
      <LinkRow title="Background" openCy="settings-background" onOpen={() => setOpen("background")} value={BACKGROUND_TINTS.find((t) => t.value === backgroundTint)?.label} />
      <LinkRow title="Navigation order" openCy="settings-nav-order" onOpen={() => setOpen("order")} />

      <ResponsiveDialog open={open === "colour"} onOpenChange={onOpenChange}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>Which colour?</DialogTitle>
            <DialogDescription>One colour for each mode.</DialogDescription>
          </ResponsiveDialogHeader>
          <div className="no-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-1">
            {colours.map((c) => (
              <div key={c.label}>
                <p className={field}>{c.label}</p>
                <div role="radiogroup" aria-label={`${c.label} accent color`} className="flex flex-wrap gap-3 p-1">
                  {colorPresets.map((p) => (
                    <button key={p.label} type="button" role="radio" title={p.label} aria-label={p.label} aria-checked={c.value === p.value} onClick={() => c.onChange(p.value)} className={swatch} style={{ background: p.value }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <ResponsiveDialog open={open === "background"} onOpenChange={onOpenChange}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>What’s behind?</DialogTitle>
            <DialogDescription>The tint of the page.</DialogDescription>
          </ResponsiveDialogHeader>
          <div role="radiogroup" aria-label="Background" className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
            {BACKGROUND_TINTS.map((tint) => (
              <button
                key={tint.value}
                type="button"
                role="radio"
                aria-checked={backgroundTint === tint.value}
                data-cy={`background-tint-${tint.value}`}
                onClick={() => onBackgroundTintChange(tint.value)}
                className="group flex min-h-14 w-full cursor-pointer items-center gap-3.5 border-b border-border text-left text-[1.0625rem] font-semibold outline-none focus-visible:underline"
              >
                <span className="size-7 shrink-0 outline-1 outline-border" style={{ background: tint.swatch }} />
                <span className="flex-1">{tint.label}</span>
                <span className="invisible text-[0.9375rem] group-aria-checked:visible" aria-hidden="true">In use</span>
              </button>
            ))}
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <ResponsiveDialog open={open === "order"} onOpenChange={onOpenChange}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>What comes first?</DialogTitle>
            <DialogDescription>The order of the pages in the menu.</DialogDescription>
          </ResponsiveDialogHeader>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
            {navOrderedItems.map((item, index) => {
              const pinned = item.href === PINNED_HREF;
              return (
                <Row
                  key={item.href}
                  icon={item.icon}
                  title={item.label}
                  className="min-h-14 py-1.5"
                  end={
                    pinned ? (
                      <span className="text-[0.9375rem] text-muted-foreground">Pinned</span>
                    ) : (
                      (["up", "down"] as const).map((way) => (
                        <Button
                          key={way}
                          variant="ghost"
                          size="icon"
                          className={cn("size-11", way === "down" && "-mr-2")}
                          disabled={way === "up" ? index <= 1 : index === navOrderedItems.length - 1}
                          onClick={() => moveNavItem(index, way === "up" ? -1 : 1)}
                          aria-label={`Move ${item.label} ${way}`}
                        >
                          {way === "up" ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
                        </Button>
                      ))
                    )
                  }
                />
              );
            })}
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </Block>
  );
}
