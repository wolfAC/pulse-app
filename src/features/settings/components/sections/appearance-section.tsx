import { Palette } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { SettingsSection, SettingsRow } from "../settings-ui";
import { Theme } from "@/store/slices/app";
import { currencies } from "@/features/finance/constants";

interface AppearanceSectionProps {
  theme: Theme;
  currency: string;
  primaryColor: string;
  onThemeChange: (value: Theme) => void;
  onCurrencyChange: (value: string) => void;
  onColorChange: (value: string) => void;
  colorPresets: { label: string; value: string; ring: string }[];
  id?: string;
}

export function AppearanceSection({
  theme,
  currency,
  primaryColor,
  onThemeChange,
  onCurrencyChange,
  onColorChange,
  colorPresets,
  id,
}: AppearanceSectionProps) {
  return (
    <SettingsSection
      icon={Palette}
      title="Appearance"
      description="Customize the look and feel"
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
    </SettingsSection>
  );
}
