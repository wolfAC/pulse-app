import { Shield } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SettingsSection } from "../settings-ui";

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
  return (
    <SettingsSection
      icon={Shield}
      title="Security"
      description="Manage your PIN and account security"
      id={id}
    >
      <div className="space-y-2">
        <Label htmlFor="newPin">Update PIN</Label>
        <div className="flex gap-2">
          <Input
            id="newPin"
            type="password"
            placeholder="Enter new 4-6 digit PIN"
            value={newPin}
            onChange={(e) => onPinChange(e.target.value)}
            maxLength={6}
          />
          <Button onClick={onUpdatePin} disabled={!canUpdatePin}>
            Update
          </Button>
        </div>
        {pinError ? (
          <p className="text-xs text-destructive">{pinError}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            PIN must be 4-6 digits
          </p>
        )}
      </div>
    </SettingsSection>
  );
}
