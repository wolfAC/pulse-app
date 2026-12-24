"use client";

import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { useMobileContext } from "@/contexts/mobile-context";
import { AssistantModelSection } from "@/features/ai/components/assistant-model-section";
import { ReplyVoiceSection } from "@/features/ai/components/reply-voice-section";
import { VoiceModelSection } from "@/features/ai/components/voice-model-section";
import {
  useClearAIMemory,
  useDeleteAIMemory,
  useImportAIRules,
  useUpdateAIMemory,
} from "@/features/ai/hooks/mutations";
import { useAIMemory } from "@/features/ai/hooks/queries";
import type { RuleInput } from "@/features/ai/utils/rules";
import { usePremium } from "@/features/premium/hooks/usePremium";
import { useToast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { cn } from "@/lib/utils";

import { AssistantMemorySection } from "./sections/assistant-memory-section";

type Tab = "model" | "voice" | "rules";

const TAB_LABEL: Record<Tab, string> = { model: "Model", voice: "Voice", rules: "Rules" };

const TAB_HINT: Record<Tab, string> = {
  model: "The on-device model that answers your questions.",
  voice: "How the assistant hears you and how it reads replies back.",
  rules: "What you have taught the assistant. Stays on your devices and in your own backup.",
};

/**
 * Settings → Assistant. The model, the two voices and the taught rules on one screen, split into tabs.
 * Every panel stays mounted (the inactive ones are only hidden) so a download keeps running and
 * keeps its progress while you look at another tab. The chosen tab lives in the URL (`?tab=`).
 */
export function AssistantSettingsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { isMobile } = useMobileContext();
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const { hasFeature } = usePremium();
  const hasAssistant = hasFeature(PREMIUM_FEATURES.ADVANCED_ANALYTICS);

  const { entries } = useAIMemory(currentEmail);
  const updateMemory = useUpdateAIMemory();
  const deleteMemory = useDeleteAIMemory();
  const clearMemory = useClearAIMemory();
  const importRules = useImportAIRules();

  // Without the premium feature only the rules can still be managed (they stay editable after a downgrade).
  const tabs: Tab[] = hasAssistant ? ["model", "voice", "rules"] : ["rules"];
  const requested = params.get("tab");
  const tab = (tabs as string[]).includes(requested ?? "") ? (requested as Tab) : tabs[0];

  const selectTab = (next: Tab) => {
    const search = new URLSearchParams(params.toString());
    search.set("tab", next);
    router.replace(`${pathname}?${search.toString()}`, { scroll: false });
  };

  const fail = (title: string) => (error: unknown) =>
    toast({ variant: "destructive", title, description: error instanceof Error ? error.message : "Something went wrong." });

  const handleExportRules = async (markdown: string) => {
    try {
      const fileName = "pulse-assistant-rules.md";
      const desktop = window.desktop;
      if (desktop?.saveFile && desktop.writeTextFile) {
        const path = await desktop.saveFile({ defaultName: fileName });
        if (!path) return;
        await desktop.writeTextFile(path, markdown);
      } else {
        const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
        const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
      toast({ title: "Rules exported", description: "Your assistant rules were saved as a markdown file." });
    } catch (error) {
      fail("Couldn't export rules")(error);
    }
  };

  const handleImportRules = (rules: RuleInput[]) => {
    if (!currentEmail) return;
    importRules.mutate(
      { userEmail: currentEmail, rules },
      {
        onSuccess: ({ saved, failed }) =>
          failed.length
            ? toast({ variant: "destructive", title: `Imported ${saved}, skipped ${failed.length}`, description: failed[0].reason })
            : toast({ title: "Rules imported", description: `${saved} rule${saved === 1 ? "" : "s"} saved.` }),
        onError: fail("Couldn't import rules"),
      },
    );
  };

  const handleUpdateMemory = (id: string, content: string) => {
    updateMemory.mutate(
      { id, content },
      {
        onSuccess: () => toast({ title: "Memory updated", description: "The assistant will use your change." }),
        onError: fail("Couldn't update memory"),
      },
    );
  };

  const handleDeleteMemory = (id: string) => {
    deleteMemory.mutate(id, {
      onSuccess: () => toast({ title: "Memory removed", description: "The assistant has forgotten that." }),
      onError: fail("Couldn't remove memory"),
    });
  };

  const handleClearMemory = () => {
    if (!currentEmail) return;
    clearMemory.mutate(currentEmail, {
      onSuccess: () => toast({ title: "Memory cleared", description: "The assistant has forgotten everything." }),
      onError: fail("Couldn't clear memory"),
    });
  };

  // Hidden panels stay in the DOM; this keeps one visible at a time and fades it in when chosen.
  const panel = (value: Tab) => cn("space-y-6", tab !== value && "hidden", tab === value && "animate-in fade-in-0 slide-in-from-bottom-1 duration-300");

  return (
    <div
      className="flex h-full flex-col overflow-hidden px-4 pt-4 animate-in fade-in-0 slide-in-from-right-4 duration-300 lg:px-6 lg:pt-6"
      data-cy="assistant-settings"
    >
      <PageHeader
        title="Assistant"
        description={TAB_HINT[tab]}
        className="mb-4"
        action={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-my-1 size-11 shrink-0"
            aria-label="Back to settings"
            data-cy="assistant-settings-back"
            onClick={() => router.back()}
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Button>
        }
      />

      <div className="max-w-2xl">
        {tabs.length > 1 && (
          <NavTabs
            value={tab}
            onValueChange={selectTab}
            fullWidth
            tabs={tabs.map((value) => ({ value, label: TAB_LABEL[value] }))}
          />
        )}
      </div>

      <div className={cn("no-scrollbar mt-4 min-h-0 max-w-2xl flex-1 overflow-y-auto", isMobile ? "pb-dock" : "pb-4")}>
        {hasAssistant && (
          <div className={panel("model")} data-cy="assistant-tab-model" hidden={tab !== "model"}>
            <AssistantModelSection id="assistant-model" />
          </div>
        )}
        {hasAssistant && (
          <div className={panel("voice")} data-cy="assistant-tab-voice" hidden={tab !== "voice"}>
            <VoiceModelSection id="voice-model" />
            <ReplyVoiceSection id="reply-voice" />
          </div>
        )}
        <div className={panel("rules")} data-cy="assistant-tab-rules" hidden={tab !== "rules"}>
          <AssistantMemorySection
            entries={entries}
            onUpdate={handleUpdateMemory}
            onDelete={handleDeleteMemory}
            onClear={handleClearMemory}
            onExport={handleExportRules}
            onImport={handleImportRules}
            id="assistant-memory"
          />
        </div>
      </div>
    </div>
  );
}
