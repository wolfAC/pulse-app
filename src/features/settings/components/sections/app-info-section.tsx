"use client";

import { RefreshCw } from "lucide-react";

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

interface AppInfoSectionProps {
  version: string;
  lastChecked: number | null;
  isChecking: boolean;
  isClearing: boolean;
  clearDialogOpen: boolean;
  setClearDialogOpen: (open: boolean) => void;
  onCheckUpdate: () => void;
  onClearCache: () => void;
  className?: string;
}

export function AppInfoSection({
  version, lastChecked, isChecking, isClearing, clearDialogOpen, setClearDialogOpen, onCheckUpdate, onClearCache, className,
}: AppInfoSectionProps) {
  return (
    <Block title="About" id="about" className={className}>
      <LinkRow
        title="Version"
        value={<span data-cy="app-version">v{version.replace(/^v/, "")}</span>}
        sub={
          isChecking
            ? "Checking for updates…"
            : lastChecked
              ? `Last checked ${new Date(lastChecked).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
              : "Tap to check for updates"
        }
        openCy="check-update-button"
        onOpen={() => !isChecking && onCheckUpdate()}
      />
      <LinkRow
        title="Clear cache"
        sub={isClearing ? "Clearing…" : "Removes downloaded app files"}
        openCy="clear-cache-button"
        onOpen={() => !isClearing && setClearDialogOpen(true)}
      />

      <AlertDialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear the cache?</AlertDialogTitle>
            <AlertDialogDescription>
              Downloaded app files load again and Zenso reloads. Your data stays.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Leave it</AlertDialogCancel>
            <AlertDialogAction onClick={onClearCache} icon={<RefreshCw aria-hidden="true" />} data-cy="clear-cache-confirm">
              Clear the cache
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Block>
  );
}
