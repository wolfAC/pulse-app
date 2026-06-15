"use client";

import { Shield } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SettingsSection } from "../settings-ui";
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
      icon={Shield}
      title="Security"
      description="Manage your PIN and account security"
      id={id}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="newPin">New PIN</Label>
          <Input
            id="newPin"
            type="password"
            placeholder="Enter new 4-6 digit PIN"
            value={newPin}
            onChange={(e) => onPinChange(e.target.value)}
            maxLength={6}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPin">Confirm PIN</Label>
          <Input
            id="confirmPin"
            type="password"
            placeholder="Re-enter new PIN"
            value={confirmPin}
            onChange={(e) =>
              setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            maxLength={6}
          />
          {confirmError ? (
            <p className="text-xs text-destructive">{confirmError}</p>
          ) : pinError ? (
            <p className="text-xs text-destructive">{pinError}</p>
          ) : (
            <p className="text-xs text-muted-foreground">PIN must be 4-6 digits</p>
          )}
        </div>
        <div className="flex justify-end">
          <Button onClick={onUpdatePin} disabled={!canSubmit}>
            Update PIN
          </Button>
        </div>
      </div>
    </SettingsSection>
  );
}
