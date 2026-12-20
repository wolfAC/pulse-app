"use client";

import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SettingsSection, SettingsRow } from "../settings-ui";
import { useState, useEffect } from "react";

interface SecuritySectionProps {
  newPin: string;
  onPinChange: (val: string) => void;
  onUpdatePin: () => Promise<void>;
  pinError: string;
  canUpdatePin: boolean;
  id?: string;
}

export function SecuritySection({
  newPin,
  onPinChange,
  onUpdatePin,
  pinError,
  canUpdatePin,
  id,
}: SecuritySectionProps) {
  const [confirmPin, setConfirmPin] = useState("");

  useEffect(() => {
    if (!newPin) setConfirmPin("");
  }, [newPin]);

  const confirmError =
    confirmPin.length > 0 && confirmPin !== newPin ? "PINs do not match" : "";
  const canSubmit = canUpdatePin && confirmPin === newPin && confirmPin.length >= 4;

  return (
    <SettingsSection
      title="Security"
      description="Manage your PIN and account security"
      id={id}
    >
      <SettingsRow label="New PIN" controlId="newPin">
        <Input
          id="newPin"
          type="password"
          placeholder="4-6 digits"
          value={newPin}
          onChange={(e) => onPinChange(e.target.value)}
          maxLength={6}
          className="h-9 w-44 sm:w-64"
        />
      </SettingsRow>

      <SettingsRow
        label="Confirm PIN"
        hint={confirmError || pinError || "PIN must be 4-6 digits"}
        hintTone={confirmError || pinError ? "error" : "default"}
        controlId="confirmPin"
      >
        <Input
          id="confirmPin"
          type="password"
          placeholder="Re-enter PIN"
          value={confirmPin}
          onChange={(e) =>
            setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
          maxLength={6}
          className="h-9 w-44 sm:w-64"
        />
      </SettingsRow>

      {/* Only offered once a new PIN is being typed */}
      {newPin && (
        <div className="flex justify-end">
          <Button size="icon" className="size-11" title="Update PIN" onClick={onUpdatePin} disabled={!canSubmit}>
            <Check className="size-4" aria-hidden="true" />
            <span className="sr-only">Update PIN</span>
          </Button>
        </div>
      )}
    </SettingsSection>
  );
}
