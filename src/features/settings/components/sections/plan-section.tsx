import { Button } from "@/components/ui/button";
import { PremiumBadge } from "@/features/premium/components/feature-gate";
import { PremiumStatus } from "@/lib/premium";
import { Sparkles } from "lucide-react";
import { SettingsSection, SettingsRow } from "../settings-ui";

interface PlanSectionProps {
  premiumStatus: PremiumStatus;
  onUpgrade: () => void;
  id?: string;
}

export function PlanSection({ premiumStatus, onUpgrade, id }: PlanSectionProps) {
  const { isPremium, plan, expiresAt } = premiumStatus;
  const expiresAtMs = expiresAt != null ? Number(expiresAt) : null;
  const planLabel = plan
    ? plan.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : "Premium";

  return (
    <SettingsSection
      icon={Sparkles}
      title="Plan"
      description="Your current subscription"
      id={id}
    >
      <SettingsRow
        label={isPremium ? `${planLabel} plan` : "Free plan"}
        hint={
          isPremium && expiresAtMs && !Number.isNaN(expiresAtMs)
            ? `Renews ${new Date(expiresAtMs).toLocaleDateString()}`
            : "Upgrade for more features"
        }
      >
        {isPremium ? (
          <PremiumBadge />
        ) : (
          <Button size="sm" onClick={onUpgrade}>
            Upgrade
          </Button>
        )}
      </SettingsRow>
    </SettingsSection>
  );
}
