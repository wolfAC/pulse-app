"use client";

import { useRouter } from "next/navigation";

import { Block } from "@/components/ui/plate-parts";
import { LinkRow } from "../settings-ui";

interface AssistantMenuSectionProps {
  /** Without Premium the model and voice row opens the upgrade; saved rules stay editable after a downgrade. */
  hasAssistant: boolean;
  onUpgrade: () => void;
  ruleCount: number;
  categoryRuleCount: number;
  className?: string;
}

export function AssistantMenuSection({ hasAssistant, onUpgrade, ruleCount, categoryRuleCount, className }: AssistantMenuSectionProps) {
  const router = useRouter();
  const rules = `${ruleCount} rule${ruleCount === 1 ? "" : "s"}`;
  return (
    <Block title="Assistant" className={className}>
      {!hasAssistant && <LinkRow title="Model and voice" value="Premium" openCy="assistant-settings-upgrade" onOpen={onUpgrade} />}
      {(hasAssistant || ruleCount > 0) && (
        <>
          <LinkRow
            title={<span data-cy="assistant-settings-summary">{hasAssistant ? `Model, voice and ${ruleCount === 0 ? "rules" : rules}` : rules}</span>}
            openCy="assistant-settings-menu"
            onOpen={() => router.push("/settings/assistant")}
          />
          <LinkRow title="Category rules" value={categoryRuleCount} openCy="settings-category-rules" onOpen={() => router.push("/settings/assistant-rules/categories")} />
        </>
      )}
    </Block>
  );
}
