import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Eraser, Info, Loader2, RefreshCw } from "lucide-react";
import { SettingsSection, SettingsRow } from "../settings-ui";

interface AppInfoSectionProps {
  version: string;
  lastChecked: number | null;
  isChecking: boolean;
  isClearing: boolean;
  clearDialogOpen: boolean;
  setClearDialogOpen: (open: boolean) => void;
  onCheckUpdate: () => void;
  onClearCache: () => void;
  id?: string;
}

export function AppInfoSection({
  version,
  lastChecked,
  isChecking,
  isClearing,
  clearDialogOpen,
  setClearDialogOpen,
  onCheckUpdate,
  onClearCache,
  id,
}: AppInfoSectionProps) {
  return (
    <SettingsSection
      icon={Info}
      title="About"
      description="Version, updates and app storage"
      id={id}
    >
      <SettingsRow label="Version" hint="The version of Pulse you're running">
        <span
          data-cy="app-version"
          className="text-sm font-medium tabular-nums text-foreground"
        >
          v{version.replace(/^v/, "")}
        </span>
      </SettingsRow>

      <SettingsRow
        label="Check for updates"
        hint={
          lastChecked
            ? `Last checked ${new Date(lastChecked).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
            : "See if a newer version is available"
        }
      >
        <Button
          size="icon"
          variant="outline"
          onClick={onCheckUpdate}
          disabled={isChecking}
          className="size-11 shrink-0"
          data-cy="check-update-button"
          title="Check now"
        >
          {isChecking ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}
          <span className="sr-only">{isChecking ? "Checking..." : "Check now"}</span>
        </Button>
      </SettingsRow>

      <SettingsRow
        label="Clear cache"
        hint="Remove downloaded app files. Your data is kept."
      >
        <Button
          size="icon"
          variant="outline"
          onClick={() => setClearDialogOpen(true)}
          disabled={isClearing}
          className="size-11 shrink-0"
          data-cy="clear-cache-button"
          title="Clear cache"
        >
          {isClearing ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Eraser className="size-4" aria-hidden="true" />}
          <span className="sr-only">{isClearing ? "Clearing..." : "Clear cache"}</span>
        </Button>
      </SettingsRow>

      <AlertDialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear cache?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes downloaded app files and reloads Pulse. Your goals,
              logs, settings and account stay exactly as they are.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onClearCache} data-cy="clear-cache-confirm">
              Clear and reload
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsSection>
  );
}
