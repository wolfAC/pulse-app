import { useId } from "react";
import { Switch } from "@/components/ui/switch";
import type { BackgroundState } from "@/types/global";
import { SettingsSection, SettingsRow } from "../settings-ui";

interface BackgroundSectionProps {
  state: BackgroundState;
  pending: boolean;
  onTrayChange: (enabled: boolean) => void;
  onAutostartChange: (enabled: boolean) => void;
}

/** Desktop app only: keep running in the tray so reminders arrive with the window closed. */
export function BackgroundSection({ state, pending, onTrayChange, onAutostartChange }: BackgroundSectionProps) {
  const trayId = useId();
  const autostartId = useId();

  return (
    <SettingsSection
      title="Background"
      description="Keep Pulse running so event reminders arrive with the window closed"
    >
      <SettingsRow
        label="Keep running in the tray"
        hint={
          state.trayAvailable
            ? "Closing the window hides Pulse instead of quitting, so reminders still arrive. Quit from the tray menu."
            : "This desktop has no system tray, so closing the window quits Pulse."
        }
        controlId={trayId}
      >
        <Switch
          id={trayId}
          checked={state.trayAvailable && state.trayEnabled}
          disabled={!state.trayAvailable || pending}
          onCheckedChange={onTrayChange}
          data-cy="background-tray-switch"
        />
      </SettingsRow>

      <SettingsRow
        label="Launch at login"
        hint="Start Pulse hidden in the tray when you sign in to your computer"
        controlId={autostartId}
      >
        <Switch
          id={autostartId}
          checked={state.autostart}
          disabled={pending}
          onCheckedChange={onAutostartChange}
          data-cy="background-autostart-switch"
        />
      </SettingsRow>
    </SettingsSection>
  );
}
