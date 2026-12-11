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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { DialogTitle } from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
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
          size="sm"
          className="shrink-0 gap-2"
          onClick={() => setSignOutDialogOpen(true)}
        >
          <LogOut className="size-3.5" aria-hidden="true" /> Sign Out
        </Button>
        <ResponsiveDialog open={signOutDialogOpen} onOpenChange={setSignOutDialogOpen}>
          <ResponsiveDialogContent showCloseButton={false}>
            <ResponsiveDialogHeader className="pt-4">
              <DialogTitle>Sign out?</DialogTitle>
              <ResponsiveDialogDescription>
                You will be returned to the login screen. Any unsaved changes
                will be lost.
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <ResponsiveDialogFooter className="flex-row gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setSignOutDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={() => {
                  setSignOutDialogOpen(false);
                  onLogout();
                }}
              >
                Sign Out
              </Button>
            </ResponsiveDialogFooter>
          </ResponsiveDialogContent>
        </ResponsiveDialog>
      </SettingsRow>

      {/* Delete All Data Dialog */}
      <SettingsRow label="Delete all data" hint="Permanently remove everything on this device">
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm" className="shrink-0 gap-2">
              <Trash2 className="size-3.5" aria-hidden="true" /> Delete All Data
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete all your financial data —
                transactions, budgets, savings goals, and settings. This cannot
                be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-row justify-end">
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
