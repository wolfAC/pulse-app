"use client";

import { LogOut } from "lucide-react";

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
import { Block } from "@/components/ui/plate-parts";
import { LinkRow } from "../settings-ui";

interface DangerZoneSectionProps {
  signOutDialogOpen: boolean;
  setSignOutDialogOpen: (open: boolean) => void;
  deleteDialogOpen: boolean;
  setDeleteDialogOpen: (open: boolean) => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
  className?: string;
}

export function DangerZoneSection({
  signOutDialogOpen, setSignOutDialogOpen, deleteDialogOpen, setDeleteDialogOpen, onLogout, onDeleteAccount, className,
}: DangerZoneSectionProps) {
  return (
    <Block title="Danger zone" className={className}>
      <LinkRow title="Sign out" openCy="settings-sign-out" onOpen={() => setSignOutDialogOpen(true)} />
      <LinkRow title="Delete all data" danger openCy="settings-delete-data" onOpen={() => setDeleteDialogOpen(true)} />

      <AlertDialog open={signOutDialogOpen} onOpenChange={setSignOutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>Your data stays. Your PIN lets you back in.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction onClick={onLogout} icon={<LogOut aria-hidden="true" />}>Sign out</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete everything?</AlertDialogTitle>
            <AlertDialogDescription>
              Erases this device. A Drive backup stays.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction tone="danger" onClick={onDeleteAccount}>Delete everything</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Block>
  );
}
