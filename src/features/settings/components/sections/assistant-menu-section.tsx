import { ChevronRight, Sparkles } from "lucide-react";
import Link from "next/link";

import { SettingsSection } from "../settings-ui";

/** The one Settings row for the assistant: its model, voices and rules have their own screen. */
export function AssistantMenuSection({ ruleCount }: { ruleCount: number }) {
  return (
    <SettingsSection title="Assistant" description="Model, voice and rules for the on-device assistant.">
      <Link
        href="/settings/assistant"
        className="group flex min-h-14 items-center gap-3.5 rounded-md transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-cy="assistant-settings-menu"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-200 group-active:scale-90">
          <Sparkles className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">Assistant settings</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground" data-cy="assistant-settings-summary">
            Model, voice and {ruleCount === 0 ? "rules" : `${ruleCount} rule${ruleCount === 1 ? "" : "s"}`}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </SettingsSection>
  );
}
