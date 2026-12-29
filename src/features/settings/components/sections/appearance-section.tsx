"use client";

import { ChevronDown, ChevronUp, CircleDollarSign } from "lucide-react";

import { usePop } from "@/hooks/use-pop";
import { Button } from "@/components/ui/button";
import { CURRENCY_ICONS } from "@/components/ui/currency-input";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { Block, Row } from "@/components/ui/plate-parts";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import { Switch } from "@/components/ui/switch";
import { currencies } from "@/features/finance/constants";
import { HOME_HREF, MIN_AREAS, type NavItem } from "@/features/navigation/constants";
import { customValue, DARK_PAIRS, DEFAULT_PRIMARY_COLOR, inTheme, isCustom, LIGHT_PAIRS, pairOf, type ColourPair } from "@/lib/prefs/accents";
import type { Prefs, UiScale } from "@/lib/prefs/types";
import { canFollowColours } from "@/lib/desktop/app-look";
import { cn } from "@/lib/utils";
import { LinkRow, SwitchRow } from "../settings-ui";
import { CustomColours } from "./custom-colours";

interface AppearanceSectionProps {
  currency: string;
  activeContext: Prefs["activeContext"];
  primaryColor: string;
  /** The last pair of one's own colours. */
  customColor?: string;
  /** Android: the icon on the home screen follows the colours. */
  iconFollows: boolean;
  onIconFollowsChange: (on: boolean) => void;
  uiScale: UiScale;
  navOrderedItems: NavItem[];
  hiddenAreas: string[];
  onHiddenAreasChange: (hrefs: string[]) => void;
  onCurrencyChange: (value: string) => void;
  onContextChange: (value: Prefs["activeContext"]) => void;
  /** The device's own light or dark, whichever it is now. */
  followsSystem: boolean;
  onColorChange: (color: string, followSystem: boolean) => void;
  onUiScaleChange: (scale: UiScale) => void;
  onNavReorder: (hrefs: string[]) => void;
  className?: string;
}

const SIZES: { value: UiScale; label: string }[] = [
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
const THEMES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

/** A pair as it looks in the app: the upper plate and the page, with the cut between them. */
const duo = ({ top, below }: ColourPair) => `linear-gradient(128deg, ${top} 50%, ${below} 50%)`;

/** Custom, before any was made. */
const ANY_COLOUR = "conic-gradient(#e5484d, #f5a524, #46a758, #0091b3, #3d4fe0, #a144af, #e5484d)";

const field = "mb-1.5 text-[0.9375rem] font-semibold";

export function AppearanceSection({
  currency, activeContext, primaryColor, followsSystem, customColor, iconFollows, onIconFollowsChange, uiScale, navOrderedItems, hiddenAreas,
  onCurrencyChange, onContextChange, onColorChange,
  onUiScaleChange, onNavReorder, onHiddenAreasChange, className,
}: AppearanceSectionProps) {
  const [open, setOpen] = usePop<"colour" | "custom" | "order">("look");
  const pair = pairOf(primaryColor);
  // Starts from the last ones made, or from the pair being worn.
  const openCustom = () => {
    if (!isCustom(primaryColor)) onColorChange(customColor ?? customValue(pair.top, pair.below), false);
    setOpen("custom");
  };
  const onOpenChange = (next: boolean) => !next && setOpen(null);

  const onCount = navOrderedItems.filter((i) => !hiddenAreas.includes(i.href)).length;
  const toggleArea = (href: string, on: boolean) => {
    if (!on && onCount <= MIN_AREAS) return;
    onHiddenAreasChange(on ? hiddenAreas.filter((h) => h !== href) : [...hiddenAreas, href]);
  };

  const moveNavItem = (index: number, direction: -1 | 1) => {
    const next = [...navOrderedItems];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    if (next[index].href === HOME_HREF || next[target].href === HOME_HREF) return;
    [next[index], next[target]] = [next[target], next[index]];
    onNavReorder(next.map((i) => i.href));
  };

  return (
    <Block title="Appearance" id="appearance" className={className}>
      <div className="pt-1">
        <p className={field}>Size</p>
        <Segments label="Display density" dataCy="ui-scale" value={uiScale} onValueChange={onUiScaleChange} options={SIZES} />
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
        title="Colours"
        openCy="settings-colour"
        onOpen={() => setOpen("colour")}
        value={
          <span className="flex items-center gap-2.5">
            {pair.label}
            <span className="size-5 shadow-[inset_0_0_0_1px_var(--border)]" style={{ background: duo(pair) }} aria-hidden="true" />
          </span>
        }
      />
      <LinkRow title="Menu" openCy="settings-nav-order" onOpen={() => setOpen("order")} value={hiddenAreas.length ? `${onCount} of ${navOrderedItems.length} on` : "All on"} />

      <ResponsiveDialog open={open === "colour"} onOpenChange={onOpenChange}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>Which colours?</DialogTitle>
            <DialogDescription>One on top, one below.</DialogDescription>
          </ResponsiveDialogHeader>
          <div className="px-5 pt-1 pb-5">
            <Segments
              label="Light or dark"
              dataCy="theme"
              value={followsSystem ? "system" : pair.dark ? "dark" : "light"}
              onValueChange={(v) => (v === "system" ? onColorChange(isCustom(primaryColor) ? DEFAULT_PRIMARY_COLOR : primaryColor, true) : onColorChange(inTheme(pair, v === "dark").top, false))}
              options={THEMES}
            />
          </div>
          <div role="radiogroup" aria-label="Colours" className="no-scrollbar grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-x-3 gap-y-4 overflow-y-auto px-5 pt-1 pb-6">
            {(pair.dark ? DARK_PAIRS : LIGHT_PAIRS).map((p) => (
              <button key={p.label} type="button" role="radio" title={p.label} aria-label={p.label} aria-checked={primaryColor === p.top} onClick={() => onColorChange(p.top, followsSystem)} className="group cursor-pointer text-left text-[0.9375rem] font-semibold outline-none focus-visible:underline">
                <span aria-hidden="true" className="mb-1.5 block h-18 shadow-[inset_0_0_0_1px_var(--border)] outline-offset-2 outline-foreground group-aria-checked:outline-3" style={{ background: duo(p) }} />
                {p.label}
              </button>
            ))}
            <button type="button" role="radio" title="Custom" aria-label="Custom" aria-checked={isCustom(primaryColor)} data-cy="colour-custom" onClick={openCustom} className="group cursor-pointer text-left text-[0.9375rem] font-semibold outline-none focus-visible:underline">
              <span aria-hidden="true" className="mb-1.5 block h-18 shadow-[inset_0_0_0_1px_var(--border)] outline-offset-2 outline-foreground group-aria-checked:outline-3" style={{ background: customColor ? duo(pairOf(customColor)) : ANY_COLOUR }} />
              Custom
            </button>
            {canFollowColours() && (
              <div className="col-span-2">
                <SwitchRow
                  title="App icon follows my colours"
                  sub="Changes when you leave the app. Your phone may move the icon."
                  checked={iconFollows}
                  onCheckedChange={onIconFollowsChange}
                  dataCy="icon-follows"
                />
              </div>
            )}
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <CustomColours open={open === "custom"} onOpenChange={onOpenChange} value={primaryColor} onColorChange={(v) => onColorChange(v, false)} />

      <ResponsiveDialog open={open === "order"} onOpenChange={onOpenChange}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>What’s in the menu?</DialogTitle>
            <DialogDescription>Keep at least four on.</DialogDescription>
          </ResponsiveDialogHeader>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
            {navOrderedItems.map((item, index) => {
              const pinned = item.href === HOME_HREF;
              const isOn = !hiddenAreas.includes(item.href);
              return (
                <Row
                  key={item.href}
                  icon={item.icon}
                  title={item.label}
                  className={cn("min-h-14 py-1.5", !isOn && "text-muted-foreground")}
                  end={
                    pinned ? (
                      <span className="text-[0.9375rem] text-muted-foreground">Always on</span>
                    ) : (
                      <>
                        {(["up", "down"] as const).map((way) => (
                        <Button
                          key={way}
                          variant="ghost"
                          size="icon"
                          className="size-11"
                          disabled={way === "up" ? index <= 1 : index === navOrderedItems.length - 1}
                          onClick={() => moveNavItem(index, way === "up" ? -1 : 1)}
                          aria-label={`Move ${item.label} ${way}`}
                        >
                          {way === "up" ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
                        </Button>
                      ))}
                        <Switch
                          className="ml-2"
                          checked={isOn}
                          disabled={isOn && onCount <= MIN_AREAS}
                          onCheckedChange={(on) => toggleArea(item.href, on)}
                          aria-label={`${item.label} in the menu`}
                          data-cy={`area-on-${item.href.slice(1)}`}
                        />
                      </>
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
