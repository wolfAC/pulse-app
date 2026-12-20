import { Trash2, LogOut } from "lucide-react";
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
import { SettingsSection, SettingsRow } from "../settings-ui";

interface DangerZoneSectionProps {
  signOutDialogOpen: boolean;
  setSignOutDialogOpen: (open: boolean) => void;
  deleteDialogOpen: boolean;
  setDeleteDialogOpen: (open: boolean) => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
}

export function DangerZoneSection({
  signOutDialogOpen,
  setSignOutDialogOpen,
  deleteDialogOpen,
  setDeleteDialogOpen,
  onLogout,
  onDeleteAccount,
}: DangerZoneSectionProps) {
  return (
    <SettingsSection
      title="Danger zone"
      description="Irreversible actions"
      className="border-destructive/30"
    >
        {/* Sign Out Dialog */}
      <SettingsRow label="Sign out" hint="Return to the login screen">
        <Button
          variant="outline"
          size="icon"
          className="size-11 shrink-0"
          onClick={() => setSignOutDialogOpen(true)}
        >
          <LogOut className="size-4" aria-hidden="true" />
          <span className="sr-only">Sign Out</span>
        </Button>
        <AlertDialog open={signOutDialogOpen} onOpenChange={setSignOutDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Sign out?</AlertDialogTitle>
              <AlertDialogDescription>
                You will be returned to the login screen.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={onLogout}>Sign Out</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SettingsRow>

      {/* Delete All Data Dialog */}
      <SettingsRow label="Delete all data" hint="Permanently remove everything on this device">
        <Button
          variant="destructive"
          size="icon"
          className="size-11 shrink-0"
          onClick={() => setDeleteDialogOpen(true)}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          <span className="sr-only">Delete All Data</span>
        </Button>
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete all data?</AlertDialogTitle>
              <AlertDialogDescription>
                All your financial data (transactions, budgets, savings goals)
                and settings on this device will be permanently deleted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={onDeleteAccount}
              >
                Yes, delete everything
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SettingsRow>
    </SettingsSection>
  );
}
