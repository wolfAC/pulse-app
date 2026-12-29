"use client";

import { Tabs } from "radix-ui";
import { PlateScreen } from "@/components/layout/plate-screen";
import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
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
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { PageTitle } from "./page-title";
import { SwitchRow } from "./settings-ui";
import { AssistantMemorySection } from "./sections/assistant-memory-section";

type Tab = "model" | "voice" | "rules";

const TAB_LABEL: Record<Tab, string> = { model: "Model", voice: "Voice", rules: "Rules" };

/**
 * Settings → Assistant. The model, the two voices and the taught rules on one screen, split into tabs.
 * Every panel stays mounted (the inactive ones are only hidden) so a download keeps running and
 * keeps its progress while you look at another tab. The chosen tab lives in the URL (`?tab=`).
 */
export function AssistantSettingsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const updatePrefs = useUpdatePrefs();
  const speakReplies = usePrefs((p) => p.aiSpeakReplies).data ?? false;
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
    // Not the router: it fetches the page again, and when that fails it restarts the whole app.
    window.history.replaceState(null, "", `${pathname}?${search.toString()}`);
  };

  const fail = (title: string) => (error: unknown) =>
    toast({ variant: "destructive", title, description: error instanceof Error ? error.message : "Something went wrong." });

  const handleExportRules = async (markdown: string) => {
    try {
      const fileName = "zenso-assistant-rules.md";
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

  return (
    // The tabs are its own, not PlateScreen's: every panel stays mounted (the others only hidden) so a download keeps
    // running and keeps its progress while another tab is open.
    <PlateScreen single heading={TAB_LABEL[tab]}>
      <PageTitle title="Assistant settings" sub="It runs on this device" />
      <div data-cy="assistant-settings">
        <Tabs.Root value={tab} onValueChange={(v) => selectTab(v as Tab)}>
          <div className="-mx-5 mb-1.5 flex min-h-12 items-center md:mx-0">
            <Tabs.List className="flex flex-1 items-center px-2.5 md:px-0" data-swipe-lock>
              {tabs.length > 1 &&
                tabs.map((value) => (
                  <Tabs.Trigger
                    key={value}
                    value={value}
                    className="flex h-12 shrink-0 cursor-pointer items-center px-2.5 font-medium text-muted-foreground outline-none focus-visible:text-foreground focus-visible:underline max-md:data-[state=active]:sr-only md:h-11 md:px-3 md:data-[state=active]:slant md:data-[state=active]:bg-foreground md:data-[state=active]:pr-6.5 md:data-[state=active]:text-background"
                  >
                    {TAB_LABEL[value]}
                  </Tabs.Trigger>
                ))}
            </Tabs.List>
            <Button variant="ghost" size="icon" className="mr-2 size-11 shrink-0 md:mr-0" aria-label="Back to settings" data-cy="assistant-settings-back" onClick={() => router.back()}>
              <ArrowLeft className="size-5" aria-hidden="true" />
            </Button>
          </div>
        </Tabs.Root>

        {hasAssistant && (
          <div data-cy="assistant-tab-model" hidden={tab !== "model"}>
            <AssistantModelSection id="assistant-model" />
          </div>
        )}
        {hasAssistant && (
          <div data-cy="assistant-tab-voice" hidden={tab !== "voice"}>
            <SwitchRow
              title="Read replies aloud"
              checked={speakReplies}
              onCheckedChange={(next) => updatePrefs.mutate({ aiSpeakReplies: next }, { onError: fail("Couldn't save the setting") })}
              dataCy="settings-speak-replies"
            />
            <ReplyVoiceSection />
            <VoiceModelSection />
          </div>
        )}
        <div data-cy="assistant-tab-rules" hidden={tab !== "rules"}>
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
    </PlateScreen>
  );
}
