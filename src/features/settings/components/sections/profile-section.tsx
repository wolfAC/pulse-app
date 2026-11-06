import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { User } from "lucide-react";
import { getInitials } from "@/lib/utils";
import { SettingsSection } from "../settings-ui";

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
    <SettingsSection
      icon={User}
      title="Profile"
      description="Update your personal information"
      id={id}
    >
      <div className="flex items-center gap-4">
        <Avatar className="h-16 w-16">
          <AvatarImage alt="User" />
          <AvatarFallback className="bg-primary/12 text-primary-emphasis text-lg font-semibold">
            {name ? getInitials(name) : "U"}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="font-semibold tracking-tight text-foreground">{name || "User"}</p>
          <p className="text-sm text-muted-foreground">{email}</p>
        </div>
      </div>

      <Separator />

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Full Name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} disabled readOnly />
          <p className="text-xs text-muted-foreground">
            Contact support to change your email
          </p>
        </div>
        <div className="flex justify-end">
          <Button onClick={onSave} disabled={!canSave}>
            Save Changes
          </Button>
        </div>
      </div>
    </SettingsSection>
  );
}
