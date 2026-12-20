"use client";

import { PageHeader } from "@/components/ui/page-header";
import { typedDb } from "@/db/dexie";
import { orderNavItems } from "@/features/navigation/constants";
import { usePremium } from "@/features/premium/hooks/usePremium";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { auth } from "@/lib/firebase/firebase";
import { useAuth } from "@/providers/AuthProvider";
import { userRepo } from "@/repositories/userRepo";
import { useMobileContext } from "@/src/contexts/mobile-context";
import { useOpenPremiumModal } from "@/features/premium/hooks/usePremiumModal";
import { type BackupPayload, exportAppData } from "@/lib/export";
import { useImportAppData } from "../hooks/mutations";
import { DEFAULT_PREFS, type Theme, type UiScale } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
} from "firebase/auth";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AppearanceSection } from "./sections/appearance-section";
import { DangerZoneSection } from "./sections/danger-zone-section";
import { DataManagementSection } from "./sections/data-management-section";
import { NotificationsSection } from "./sections/notifications-section";
import { ProfileSection } from "./sections/profile-section";
import { SecuritySection } from "./sections/security-section";
import { AppInfoSection } from "./sections/app-info-section";
import { AssistantMemorySection } from "./sections/assistant-memory-section";
import { AssistantModelSection } from "@/features/ai/components/assistant-model-section";
import { VoiceModelSection } from "@/features/ai/components/voice-model-section";
import { useAIMemory } from "@/features/ai/hooks/queries";
import type { RuleInput } from "@/features/ai/utils/rules";
import {
  useClearAIMemory,
  useDeleteAIMemory,
  useImportAIRules,
  useUpdateAIMemory,
} from "@/features/ai/hooks/mutations";
import {
  APP_VERSION,
  checkForAppUpdate,
  clearAppCache,
  getInstalledVersion,
} from "../lib/app-maintenance";
import { ToastAction } from "@/components/ui/toast";

export function SettingsPage() {
  const router = useRouter();

  // ── prefs & session ──────────────────────────────────────────────────────
  const prefs = usePrefs().data ?? DEFAULT_PREFS;
  const updatePrefs = useUpdatePrefs();
  const {
    currency,
    primaryColor,
    backgroundTint,
    workColor,
    personalColor,
    activeContext,
    uiScale,
    navItemOrder,
    navShowLabels,
  } = prefs;
  const currentEmail = useCurrentEmail();
  const { user } = useAuth();
  const { isMobile } = useMobileContext();
  const { premiumStatus, hasFeature } = usePremium();
  const hasAssistant = hasFeature(PREMIUM_FEATURES.ADVANCED_ANALYTICS);
  const openPremiumModal = useOpenPremiumModal();

  const { theme: nextTheme, setTheme: setNextTheme } = useTheme();
  const theme = (nextTheme ?? "dark") as Theme;

  // ── local ui state ───────────────────────────────────────────────────────
  const [name, setName] = useState(user?.name ?? "");
  const [newPin, setNewPin] = useState("");
  const [notifications, setNotifications] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("budgetAlerts") !== "false"
      : true,
  );
  const [rememberMe, setRememberMe] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("rememberMe") !== "false"
      : true,
  );
  const [pinError, setPinError] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);

  useEffect(() => {
    setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence,
    );
  }, [rememberMe]);

  const handleRememberMeChange = (val: boolean) => {
    localStorage.setItem("rememberMe", String(val));
    setRememberMe(val);
  };

  const handleNotificationsChange = (val: boolean) => {
    localStorage.setItem("budgetAlerts", String(val));
    setNotifications(val);
  };

  const savedName = useRef(user?.name ?? "");
  const isProfileDirty = name !== savedName.current;

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── helpers ───────────────────────────────────────────────────────────────
  const { toast } = useToast();
  const flash = () => {
    toast({
      title: "Saved",
      description: "Your changes have been saved successfully.",
    });
  };

  // ── assistant memory ──────────────────────────────────────────────────────
  const { entries: memoryEntries } = useAIMemory(currentEmail);
  const updateMemory = useUpdateAIMemory();
  const deleteMemory = useDeleteAIMemory();
  const clearMemory = useClearAIMemory();
  const importRules = useImportAIRules();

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
      toast({
        variant: "destructive",
        title: "Couldn't export rules",
        description: error instanceof Error ? error.message : "Something went wrong.",
      });
    }
  };

  const handleImportRules = (rules: RuleInput[]) => {
    if (!currentEmail) return;
    importRules.mutate(
      { userEmail: currentEmail, rules },
      {
        onSuccess: ({ saved, failed }) =>
          failed.length
            ? toast({
                variant: "destructive",
                title: `Imported ${saved}, skipped ${failed.length}`,
                description: failed[0].reason,
              })
            : toast({ title: "Rules imported", description: `${saved} rule${saved === 1 ? "" : "s"} saved.` }),
        onError: (error) =>
          toast({
            variant: "destructive",
            title: "Couldn't import rules",
            description: error instanceof Error ? error.message : "Something went wrong.",
          }),
      },
    );
  };

  const handleUpdateMemory = (id: string, content: string) => {
    updateMemory.mutate(
      { id, content },
      {
        onSuccess: () => toast({ title: "Memory updated", description: "The assistant will use your change." }),
        onError: (error) =>
          toast({
            variant: "destructive",
            title: "Couldn't update memory",
            description: error instanceof Error ? error.message : "Something went wrong.",
          }),
      },
    );
  };

  const handleDeleteMemory = (id: string) => {
    deleteMemory.mutate(id, {
      onSuccess: () => toast({ title: "Memory removed", description: "The assistant has forgotten that." }),
      onError: (error) =>
        toast({
          variant: "destructive",
          title: "Couldn't remove memory",
          description: error instanceof Error ? error.message : "Something went wrong.",
        }),
    });
  };

  const handleClearMemory = () => {
    if (!currentEmail) return;
    clearMemory.mutate(currentEmail, {
      onSuccess: () => toast({ title: "Memory cleared", description: "The assistant has forgotten everything." }),
      onError: (error) =>
        toast({
          variant: "destructive",
          title: "Couldn't clear memory",
          description: error instanceof Error ? error.message : "Something went wrong.",
        }),
    });
  };

  // ── handlers ──────────────────────────────────────────────────────────────
  const { signOut } = useAuth();
  const handleThemeChange = (value: Theme) => {
    setNextTheme(value);
    setTimeout(() => {
      const effectiveColor =
        activeContext === "work"
          ? workColor
          : activeContext === "personal"
            ? personalColor
            : primaryColor;
      const root = document.documentElement;
      root.style.setProperty("--primary", effectiveColor);
      root.style.setProperty("--ring", effectiveColor);
      root.style.setProperty("--accent", effectiveColor);
      root.style.setProperty("--sidebar-primary", effectiveColor);
      root.style.setProperty("--chart-1", effectiveColor);
      root.style.setProperty("--work-primary", workColor);
      root.style.setProperty("--personal-primary", personalColor);
    }, 0);
  };

  const handleSaveProfile = async () => {
    if (!currentEmail) return;
    try {
      await userRepo.updateProfile(currentEmail, { name });
      savedName.current = name;
      flash();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to save profile",
        description:
          error instanceof Error
            ? error.message
            : "Could not save your profile.",
      });
    }
  };

  const handleUpdatePin = async () => {
    if (!currentEmail) return;
    if (newPin.length < 4) {
      setPinError("PIN must be at least 4 digits");
      return;
    }
    try {
      await userRepo.updatePin(currentEmail, newPin);
      setNewPin("");
      setPinError("");
      flash();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update PIN",
        description:
          error instanceof Error ? error.message : "Could not update your PIN.",
      });
    }
  };

  const importAppData = useImportAppData();

  const handleExport = async () => {
    try {
      const payload = await exportAppData();
      const json = JSON.stringify(payload, null, 2);
      const fileName = `backup-${new Date().toISOString().split("T")[0]}.json`;
      const desktop = window.desktop;

      if (desktop?.saveFile && desktop.writeTextFile) {
        // Desktop shell: native save dialog (blob downloads are unreliable in
        // the system WebView).
        const path = await desktop.saveFile({ defaultName: fileName });
        if (!path) return; // user cancelled
        await desktop.writeTextFile(path, json);
      } else {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement("a"), {
          href: url,
          download: fileName,
        });
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
      toast({ title: "Export complete", description: "Your data was saved as a JSON backup." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Export failed",
        description: error instanceof Error ? error.message : "Could not export your data.",
      });
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string) as BackupPayload;
        if (!parsed?.data) throw new Error("This file is not a Pulse backup.");
        const summary = await importAppData.mutateAsync(parsed);
        const totals = Object.values(summary).reduce(
          (acc, s) => ({ imported: acc.imported + s.imported, failed: acc.failed + s.failed }),
          { imported: 0, failed: 0 },
        );
        toast({
          title: "Import complete",
          description:
            `${totals.imported} records imported` +
            (totals.failed ? `, ${totals.failed} skipped (failed validation).` : "."),
        });
      } catch (error) {
        toast({
          variant: "destructive",
          title: "Import failed",
          description: error instanceof Error ? error.message : "Could not import this file.",
        });
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDeleteAccount = async () => {
    try {
      // Clear all IndexedDB tables so data doesn't persist across logins
      await Promise.all(typedDb.tables.map((t) => t.clear()));
      // Clear localStorage (search history, preferences, etc.)
      localStorage.clear();
      await signOut();
      router.push("/login");
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete data",
        description:
          error instanceof Error
            ? error.message
            : "Could not delete your data.",
      });
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      router.push("/login");
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to sign out",
        description:
          error instanceof Error ? error.message : "Could not sign you out.",
      });
    }
  };

  const colorPresets = [
    { label: "Blue", value: "oklch(0.60 0.2 220)", ring: "#3b82f6" },
    { label: "Violet", value: "oklch(0.65 0.22 300)", ring: "#8b5cf6" },
    { label: "Cyan", value: "oklch(0.65 0.15 200)", ring: "#06b6d4" },
    { label: "Green", value: "oklch(0.65 0.18 145)", ring: "#22c55e" },
    { label: "Amber", value: "oklch(0.70 0.18 75)", ring: "#f59e0b" },
    { label: "Rose", value: "oklch(0.60 0.22 15)", ring: "#f43f5e" },
    { label: "Pink", value: "oklch(0.65 0.2 330)", ring: "#ec4899" },
    { label: "Orange", value: "oklch(0.68 0.2 45)", ring: "#f97316" },
  ];

  const orderedNavItems = orderNavItems(navItemOrder);

  const handleUiScaleChange = (scale: UiScale) => {
    updatePrefs.mutate({ uiScale: scale });
  };

  const applyColorVars = (
    effectiveColor: string,
    wColor: string,
    pColor: string,
  ) => {
    const root = document.documentElement;
    root.style.setProperty("--primary", effectiveColor);
    root.style.setProperty("--ring", effectiveColor);
    root.style.setProperty("--accent", effectiveColor);
    root.style.setProperty("--sidebar-primary", effectiveColor);
    root.style.setProperty("--sidebar-ring", effectiveColor);
    root.style.setProperty("--chart-1", effectiveColor);
    root.style.setProperty("--work-primary", wColor);
    root.style.setProperty("--personal-primary", pColor);
  };

  const handleColorChange = (oklchValue: string) => {
    updatePrefs.mutate({ primaryColor: oklchValue });
    const effective =
      activeContext === "work"
        ? workColor
        : activeContext === "personal"
          ? personalColor
          : oklchValue;
    applyColorVars(effective, workColor, personalColor);
  };

  const handleWorkColorChange = (oklchValue: string) => {
    updatePrefs.mutate({ workColor: oklchValue });
    const effective =
      activeContext === "work"
        ? oklchValue
        : activeContext === "personal"
          ? personalColor
          : primaryColor;
    applyColorVars(effective, oklchValue, personalColor);
  };

  const handlePersonalColorChange = (oklchValue: string) => {
    updatePrefs.mutate({ personalColor: oklchValue });
    const effective =
      activeContext === "personal"
        ? oklchValue
        : activeContext === "work"
          ? workColor
          : primaryColor;
    applyColorVars(effective, workColor, oklchValue);
  };

  // ── about: version, update check, cache ──────────────────────────────────
  const [appVersion, setAppVersion] = useState(APP_VERSION);
  const [lastChecked, setLastChecked] = useState<number | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [clearCacheDialogOpen, setClearCacheDialogOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getInstalledVersion().then((v) => {
      if (!cancelled) setAppVersion(v);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCheckUpdate = async () => {
    setIsCheckingUpdate(true);
    try {
      const result = await checkForAppUpdate();
      setLastChecked(Date.now());
      if (result.status === "available") {
        toast({
          title: "Update available",
          description: result.version
            ? `Pulse ${result.version} is ready to ${result.manual ? "download" : "install"}.`
            : "A new version of Pulse is ready.",
          action: (
            <ToastAction
              altText={result.manual ? "Download the update" : "Apply the update"}
              onClick={() => {
                void result.apply().catch((error: unknown) =>
                  toast({
                    variant: "destructive",
                    title: "Update failed",
                    description:
                      error instanceof Error ? error.message : "Could not apply the update.",
                  }),
                );
              }}
            >
              {result.manual ? "Download" : "Update now"}
            </ToastAction>
          ),
        });
      } else if (result.status === "up-to-date") {
        toast({ title: "You're up to date", description: `Pulse v${appVersion.replace(/^v/, "")} is the latest version.` });
      } else {
        toast({
          title: "Updates aren't managed here",
          // Inside the Tauri shell this means no release is published yet (or offline).
          description: window.desktop
            ? "This is a development build, or no release has been published yet. Updates work in the installed app."
            : "This build doesn't have an update service. It refreshes when you reload.",
        });
      }
    } catch {
      toast({
        variant: "destructive",
        title: "Couldn't check for updates",
        description: "Check your connection and try again. If it keeps failing, the latest release may not include this platform yet.",
      });
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleClearCache = async () => {
    setIsClearingCache(true);
    try {
      const removed = await clearAppCache();
      toast({
        title: "Cache cleared",
        description:
          removed > 0
            ? `Removed ${removed} cached ${removed === 1 ? "store" : "stores"}. Reloading...`
            : "Nothing was cached. Reloading...",
      });
      setTimeout(() => window.location.reload(), 900);
    } catch {
      setIsClearingCache(false);
      toast({
        variant: "destructive",
        title: "Couldn't clear the cache",
        description: "Please try again.",
      });
    }
  };

  return (
    <div className="flex flex-col h-full px-4 pt-4 lg:px-6 lg:pt-6 overflow-hidden">
      <PageHeader
        title="Settings"
        description="Manage your account and preferences"
      />

      <div
        className={`flex-1 overflow-y-auto no-scrollbar ${isMobile ? "pb-dock" : "pb-4"}`}
      >
        <div className="space-y-6 max-w-2xl pt-4">
          <ProfileSection
            name={name}
            email={currentEmail}
            onNameChange={setName}
            onSave={handleSaveProfile}
            canSave={!!currentEmail && isProfileDirty}
            premiumStatus={premiumStatus}
            onUpgrade={openPremiumModal}
            id="profile"
          />

          <AppearanceSection
            theme={theme}
            currency={currency}
            primaryColor={primaryColor}
            backgroundTint={backgroundTint}
            workColor={workColor}
            personalColor={personalColor}
            uiScale={uiScale}
            navOrderedItems={orderedNavItems}
            navShowLabels={navShowLabels}
            onThemeChange={handleThemeChange}
            onCurrencyChange={(v) => updatePrefs.mutate({ currency: v })}
            onColorChange={handleColorChange}
            onBackgroundTintChange={(v) => updatePrefs.mutate({ backgroundTint: v })}
            onWorkColorChange={handleWorkColorChange}
            onPersonalColorChange={handlePersonalColorChange}
            onUiScaleChange={handleUiScaleChange}
            onNavReorder={(hrefs) => updatePrefs.mutate({ navItemOrder: hrefs })}
            onNavShowLabelsChange={(val) => updatePrefs.mutate({ navShowLabels: val })}
            colorPresets={colorPresets}
            id="appearance"
          />

          <NotificationsSection
            notifications={notifications}
            rememberMe={rememberMe}
            onNotificationsChange={handleNotificationsChange}
            onRememberMeChange={handleRememberMeChange}
          />

          <SecuritySection
            newPin={newPin}
            onPinChange={(val) => {
              setNewPin(val.replace(/\D/g, "").slice(0, 6));
              setPinError("");
            }}
            onUpdatePin={handleUpdatePin}
            pinError={pinError}
            canUpdatePin={!!currentEmail && newPin.length >= 4}
            id="security"
          />

          <DataManagementSection
            onExport={handleExport}
            onImport={handleImport}
            fileInputRef={fileInputRef}
          />

          {hasAssistant && <AssistantModelSection id="assistant-model" />}
          {hasAssistant && <VoiceModelSection id="voice-model" />}

          {(hasAssistant || memoryEntries.length > 0) && (
            <AssistantMemorySection
              entries={memoryEntries}
              onUpdate={handleUpdateMemory}
              onDelete={handleDeleteMemory}
              onClear={handleClearMemory}
              onExport={handleExportRules}
              onImport={handleImportRules}
              id="assistant-memory"
            />
          )}

          <AppInfoSection
            version={appVersion}
            lastChecked={lastChecked}
            isChecking={isCheckingUpdate}
            isClearing={isClearingCache}
            clearDialogOpen={clearCacheDialogOpen}
            setClearDialogOpen={setClearCacheDialogOpen}
            onCheckUpdate={handleCheckUpdate}
            onClearCache={handleClearCache}
            id="about"
          />

          <DangerZoneSection
            signOutDialogOpen={signOutDialogOpen}
            setSignOutDialogOpen={setSignOutDialogOpen}
            deleteDialogOpen={deleteDialogOpen}
            setDeleteDialogOpen={setDeleteDialogOpen}
            onLogout={handleLogout}
            onDeleteAccount={handleDeleteAccount}
          />
        </div>
      </div>
    </div>
  );
}
