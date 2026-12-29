"use client";

import { useRouter } from "next/navigation";

import { Block } from "@/components/ui/plate-parts";
import { LinkRow } from "../settings-ui";

export function AssistantMenuSection({ ruleCount, categoryRuleCount, className }: { ruleCount: number; categoryRuleCount: number; className?: string }) {
  const router = useRouter();
  return (
    <Block title="Assistant" className={className}>
      <LinkRow
        title={<span data-cy="assistant-settings-summary">Model, voice and {ruleCount === 0 ? "rules" : `${ruleCount} rule${ruleCount === 1 ? "" : "s"}`}</span>}
        openCy="assistant-settings-menu"
        onOpen={() => router.push("/settings/assistant")}
      />
      <LinkRow title="Category rules" value={categoryRuleCount} openCy="settings-category-rules" onOpen={() => router.push("/settings/assistant-rules/categories")} />
    </Block>
  );
}
