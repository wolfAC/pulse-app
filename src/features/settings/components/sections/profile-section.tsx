"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import { usePopOpen } from "@/hooks/use-pop";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BigInput } from "@/components/ui/form-card";
import { Block } from "@/components/ui/plate-parts";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import type { usePremium } from "@/features/premium/hooks/usePremium";
import { LinkRow } from "../settings-ui";

interface ProfileSectionProps {
  name: string;
  email: string;
  onSaveName: (name: string) => Promise<boolean>;
  premiumStatus: ReturnType<typeof usePremium>["premiumStatus"];
  onUpgrade: () => void;
  className?: string;
}

function NameForm({ initial, onSave }: { initial: string; onSave: (name: string) => void }) {
  const [name, setName] = useState(initial);
  const canSave = name.trim() !== "" && name !== initial;
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) onSave(name);
      }}
    >
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
        <BigInput id="name" aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <ResponsiveDialogFooter>
        <Button type="submit" size="lg" icon={<Check />} disabled={!canSave}>
          Save name
        </Button>
      </ResponsiveDialogFooter>
    </form>
  );
}

export function ProfileSection({ name, email, onSaveName, premiumStatus, onUpgrade, className }: ProfileSectionProps) {
  const [editing, setEditing] = usePopOpen("name");
  const { isPremium, plan, expiresAt } = premiumStatus;
  const expiresAtMs = expiresAt != null ? Number(expiresAt) : NaN;
  const planLabel = plan ? plan.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "Premium";

  return (
    <Block title="Profile" id="profile" lifted className={className}>
      <LinkRow title="Name" value={name} onOpen={() => setEditing(true)} openCy="settings-name" />
      <LinkRow title="Email" data-cy="settings-email" value={email} />
      <LinkRow
        id="plan"
        title="Plan"
        value={isPremium ? planLabel : "Free"}
        sub={isPremium && !Number.isNaN(expiresAtMs) ? `Renews ${new Date(expiresAtMs).toLocaleDateString()}` : undefined}
        onOpen={isPremium ? undefined : onUpgrade}
        openCy="settings-upgrade"
      />

      <ResponsiveDialog open={editing} onOpenChange={setEditing} asPage>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>What should we call you?</DialogTitle>
            <DialogDescription>Your name in Zenso.</DialogDescription>
          </ResponsiveDialogHeader>
          <NameForm
            initial={name}
            onSave={async (next) => {
              if (await onSaveName(next)) setEditing(false);
            }}
          />
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </Block>
  );
}
