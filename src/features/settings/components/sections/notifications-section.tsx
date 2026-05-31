import { Bell } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { SettingsSection, SettingsRow } from "../settings-ui";

interface NotificationsSectionProps {
  notifications: boolean;
  rememberMe: boolean;
  onNotificationsChange: (val: boolean) => void;
  onRememberMeChange: (val: boolean) => void;
}

export function NotificationsSection({
  notifications,
  rememberMe,
  onNotificationsChange,
  onRememberMeChange,
}: NotificationsSectionProps) {
  return (
    <SettingsSection
      icon={Bell}
      title="Notifications"
      description="Configure notification preferences"
    >
      <SettingsRow
        label="Budget Alerts"
        hint="Get notified when approaching budget limits"
      >
        <Switch
          checked={notifications}
          onCheckedChange={onNotificationsChange}
        />
      </SettingsRow>

      <Separator />

      <SettingsRow
        label="Remember Me"
        hint="Stay logged in on this device"
      >
        <Switch checked={rememberMe} onCheckedChange={onRememberMeChange} />
      </SettingsRow>
    </SettingsSection>
  );
}
