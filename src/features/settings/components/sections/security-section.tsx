"use client";

import { ArrowRight, Download, Lock, Upload } from "lucide-react";
import { useState } from "react";

import { usePop } from "@/hooks/use-pop";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PinPad } from "@/components/ui/pin-pad";
import { Block, Row } from "@/components/ui/plate-parts";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { DriveConnectionCard } from "@/features/drive/components/drive-connection-card";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { useOpenPremiumModal } from "@/features/premium/hooks/usePremiumModal";
import type { BackgroundState } from "@/types/global";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { cn } from "@/lib/utils";
import { LinkRow, SwitchRow } from "../settings-ui";

interface SecuritySectionProps {
  onUpdatePin: (pin: string) => Promise<boolean>;
  canUpdatePin: boolean;
  notifications: boolean;
  onNotificationsChange: (value: boolean) => void;
  rememberMe: boolean;
  onRememberMeChange: (value: boolean) => void;
  background: BackgroundState | null | undefined;
  backgroundPending: boolean;
  onTrayChange: (enabled: boolean) => void;
  onAutostartChange: (enabled: boolean) => void;
  onExport: () => void;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  className?: string;
}

/** The new PIN, typed twice on the number pad. */
function PinForm({ onSave, disabled }: { onSave: (pin: string) => void; disabled: boolean }) {
  const [first, setFirst] = useState("");
  const [value, setValue] = useState("");
  const confirming = first !== "";
  const mismatch = confirming && value.length >= first.length && value !== first;
  const ready = value.length >= 4 && (!confirming || value === first) && !disabled;

  const submit = () => {
    if (!ready) return;
    if (confirming) return onSave(value);
    setFirst(value);
    setValue("");
  };

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto px-5">
        <div aria-hidden="true" className="flex gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={cn("size-8 rounded-full border-3 border-foreground", i < value.length && "bg-foreground")} />
          ))}
        </div>
        <p id="pin-hint" aria-live="polite" className={cn("mt-2 text-[0.9375rem]", mismatch ? "text-destructive" : "text-muted-foreground")}>
          {mismatch ? "PINs do not match" : confirming ? "Enter it once more" : "4 to 6 digits, you enter it twice"}
        </p>
        <PinPad
          key={confirming ? "confirm" : "new"}
          id={confirming ? "confirmPin" : "newPin"}
          label={confirming ? "Confirm PIN" : "New PIN"}
          value={value}
          onChange={setValue}
          invalid={mismatch}
          describedBy="pin-hint"
          className="mt-auto min-h-56 shrink-0 text-2xl wide:text-2xl [&_svg]:size-7"
        />
      </div>
      <ResponsiveDialogFooter>
        <Button type="submit" size="lg" icon={confirming ? <Lock /> : <ArrowRight />} disabled={!ready} data-cy="pin-save">
          {confirming ? "Save PIN" : "Next"}
        </Button>
      </ResponsiveDialogFooter>
    </form>
  );
}

export function SecuritySection({
  onUpdatePin, canUpdatePin, notifications, onNotificationsChange, rememberMe, onRememberMeChange, background,
  backgroundPending, onTrayChange, onAutostartChange, onExport, onImport, fileInputRef, className,
}: SecuritySectionProps) {
  const [open, setOpen] = usePop<"pin" | "data">("security");
  const onOpenChange = (next: boolean) => !next && setOpen(null);
  const upgrade = useOpenPremiumModal();

  return (
    <Block title="Security and data" id="security" className={className}>
      <LinkRow title="PIN" openCy="settings-pin" onOpen={() => setOpen("pin")} />
      <SwitchRow title="Budget alerts" sub="When a budget is nearly used up" checked={notifications} onCheckedChange={onNotificationsChange} />
      <SwitchRow title="Remember me" sub="Stay signed in on this device" checked={rememberMe} onCheckedChange={onRememberMeChange} />
      {background && (
        <>
          <SwitchRow
            title="Keep running in the tray"
            sub={background.trayAvailable ? "Reminders still arrive with the window closed" : "This desktop has no system tray"}
            checked={background.trayAvailable && background.trayEnabled}
            disabled={!background.trayAvailable || backgroundPending}
            onCheckedChange={onTrayChange}
            dataCy="background-tray-switch"
          />
          <SwitchRow
            title="Launch at login"
            sub="Zenso starts hidden in the tray"
            checked={background.autostart}
            disabled={backgroundPending}
            onCheckedChange={onAutostartChange}
            dataCy="background-autostart-switch"
          />
        </>
      )}
      <FeatureGate
        feature={PREMIUM_FEATURES.DRIVE_SYNC}
        fallback={
          <LinkRow data-cy="premium-gate" title="Google Drive backup" sub="Back up and sync across devices" value="Premium" openCy="premium-gate-upgrade" onOpen={upgrade} />
        }
      >
        <DriveConnectionCard />
      </FeatureGate>
      <LinkRow title="Export and import" openCy="settings-data" onOpen={() => setOpen("data")} />

      <ResponsiveDialog open={open === "pin"} onOpenChange={onOpenChange} asPage>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>Pick a new PIN</DialogTitle>
            <DialogDescription>4 to 6 digits, entered twice.</DialogDescription>
          </ResponsiveDialogHeader>
          <PinForm
            disabled={!canUpdatePin}
            onSave={async (pin) => {
              if (await onUpdatePin(pin)) setOpen(null);
            }}
          />
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <ResponsiveDialog open={open === "data"} onOpenChange={onOpenChange}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>Take your data with you</DialogTitle>
          </ResponsiveDialogHeader>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
            <Row icon={Download} title="Export" sub="Everything in one file on this device" />
            <Row icon={Upload} title="Import" sub="Bring back a file you exported" />
            <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={onImport} />
          </div>
          <ResponsiveDialogFooter>
            <Button size="lg" icon={<Download />} onClick={onExport} data-cy="settings-export">
              Export now
            </Button>
            <Button variant="ghost" onClick={() => fileInputRef.current?.click()} data-cy="settings-import">
              Import a file
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </Block>
  );
}
