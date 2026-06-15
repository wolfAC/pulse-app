import { Trash2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SettingsSection } from "../settings-ui";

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
      icon={Trash2}
      title="Danger Zone"
      description="Irreversible actions"
      className="border-destructive/50"
    >
      <div className="flex gap-3">
        {/* Sign Out Dialog */}
        <Dialog open={signOutDialogOpen} onOpenChange={setSignOutDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="flex-1 gap-2">
              <LogOut className="h-4 w-4" /> Sign Out
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Sign out?</DialogTitle>
              <DialogDescription>
                You will be returned to the login screen. Any unsaved changes
                will be lost.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-row gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setSignOutDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button variant="default" onClick={onLogout}>
                Sign Out
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete All Data Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="destructive" className="flex-1 gap-2">
              <Trash2 className="h-4 w-4" /> Delete All Data
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Are you absolutely sure?</DialogTitle>
              <DialogDescription>
                This will permanently delete all your financial data —
                transactions, budgets, savings goals, and settings. This cannot
                be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-row gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setDeleteDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button variant="destructive" onClick={onDeleteAccount}>
                Yes, delete everything
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </SettingsSection>
  );
}
