import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SettingsSection, SettingsRow } from "../settings-ui";

interface ProfileSectionProps {
  name: string;
  email: string;
  onNameChange: (name: string) => void;
  onSave: () => Promise<void>;
  canSave: boolean;
  id?: string;
}

export function ProfileSection({
  name,
  email,
  onNameChange,
  onSave,
  canSave,
  id,
}: ProfileSectionProps) {
  return (
    <SettingsSection title="Profile" description="Your personal information" id={id}>
      <SettingsRow label="Name" controlId="name">
        <Input
          id="name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          className="h-9 w-44 sm:w-64"
        />
      </SettingsRow>

      {/* Stacks on phones so the address and the hint both have room */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <Label htmlFor="email" className="text-sm font-medium">Email</Label>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Contact support to change your email
          </p>
        </div>
        <Input
          id="email"
          type="email"
          value={email}
          disabled
          readOnly
          className="h-9 w-full min-w-0 border-0 bg-transparent px-0 text-muted-foreground shadow-none disabled:opacity-100 dark:bg-transparent sm:w-56 sm:text-right"
        />
      </div>

      {/* Only offered once there is something to save */}
      {canSave && (
        <div className="flex justify-end">
          <Button size="sm" onClick={onSave}>
            Save Changes
          </Button>
        </div>
      )}
    </SettingsSection>
  );
}
