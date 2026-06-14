"use client";

import { ChevronDown, ChevronUp, Navigation } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { SettingsSection, SettingsRow } from "../settings-ui";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/features/navigation/constants";

interface NavigationSectionProps {
  orderedItems: NavItem[];
  showLabels: boolean;
  onReorder: (hrefs: string[]) => void;
  onShowLabelsChange: (val: boolean) => void;
  id?: string;
}

export function NavigationSection({
  orderedItems,
  showLabels,
  onReorder,
  onShowLabelsChange,
  id,
}: NavigationSectionProps) {
  const move = (index: number, direction: -1 | 1) => {
    const next = [...orderedItems];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onReorder(next.map((i) => i.href));
  };

  return (
    <SettingsSection
      icon={Navigation}
      title="Navigation"
      description="Reorder and customise nav items across mobile and sidebar"
      id={id}
    >
      <SettingsRow label="Show Labels" hint="Display item names below icons in the mobile nav bar">
        <Switch checked={showLabels} onCheckedChange={onShowLabelsChange} />
      </SettingsRow>

      <Separator />

      <div className="space-y-1.5">
        <Label>Item Order</Label>
        <p className="text-sm text-muted-foreground">
          Drag order applies to both mobile nav bar and desktop sidebar
        </p>
        <div className="mt-2 space-y-1">
          {orderedItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg border border-border bg-muted/20 px-3 py-2.5",
                )}
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="flex-1 text-sm font-medium">{item.label}</span>
                <div className="flex gap-0.5">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                    aria-label={`Move ${item.label} up`}
                  >
                    <ChevronUp className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === orderedItems.length - 1}
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                    aria-label={`Move ${item.label} down`}
                  >
                    <ChevronDown className="size-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SettingsSection>
  );
}
