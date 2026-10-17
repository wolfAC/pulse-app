"use client";

import { PageHeader } from "@/components/ui/page-header";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { userRepo } from "@/repositories/userRepo";
import { type BackupPayload, exportAppData } from "@/lib/export";
import { useImportAppData } from "../hooks/mutations";
import { DEFAULT_PREFS, type Theme, type UiScale } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useRef, useState, useEffect } from "react";
import { setPersistence, browserLocalPersistence, browserSessionPersistence } from "firebase/auth";
import { auth } from "@/lib/firebase/firebase";
import { useAuth } from "@/providers/AuthProvider";
import { ProfileSection } from "./sections/profile-section";
import { AppearanceSection } from "./sections/appearance-section";
import { NotificationsSection } from "./sections/notifications-section";
import { SecuritySection } from "./sections/security-section";
import { DataManagementSection } from "./sections/data-management-section";
import { DangerZoneSection } from "./sections/danger-zone-section";
import { primaryNavItems } from "@/features/navigation/constants";
import { useMobileContext } from "@/src/contexts/mobile-context";
import { useToast } from "@/hooks/use-toast";

export function SettingsPage() {
  const router = useRouter();

  // ── prefs & session ──────────────────────────────────────────────────────
  const prefs = usePrefs().data ?? DEFAULT_PREFS;
  const updatePrefs = useUpdatePrefs();
  const { currency, primaryColor, uiScale, navItemOrder, navShowLabels } = prefs;
  const currentEmail = useCurrentEmail();
  const { user } = useAuth();
  const { isMobile } = useMobileContext();

  const { theme: nextTheme, setTheme: setNextTheme } = useTheme();
  const theme = (nextTheme ?? "dark") as Theme;

  // ── local ui state ───────────────────────────────────────────────────────
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(currentEmail ?? "");
  const [newPin, setNewPin] = useState("");
  const [notifications, setNotifications] = useState(true);
  const [rememberMe, setRememberMe] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("rememberMe") !== "false"
      : true,
  );
  const [pinError, setPinError] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);

  useEffect(() => {
    setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  }, [rememberMe]);

  const handleRememberMeChange = (val: boolean) => {
    localStorage.setItem("rememberMe", String(val));
    setRememberMe(val);
  };

  const savedName = useRef(user?.name ?? "");
  const savedEmail = useRef(currentEmail ?? "");
  const isProfileDirty =
    name !== savedName.current || email !== savedEmail.current;

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── helpers ───────────────────────────────────────────────────────────────
  const { toast } = useToast();
  const flash = () => {
    toast({
      title: "Saved",
      description: "Your changes have been saved successfully.",
    });
  };

  // ── handlers ──────────────────────────────────────────────────────────────
  const { signOut } = useAuth();
  const handleThemeChange = (value: Theme) => {
    setNextTheme(value);
    setTimeout(() => {
      const root = document.documentElement;
      root.style.setProperty("--primary", primaryColor);
      root.style.setProperty("--ring", primaryColor);
      root.style.setProperty("--accent", primaryColor);
      root.style.setProperty("--sidebar-primary", primaryColor);
      root.style.setProperty("--chart-1", primaryColor);
    }, 0);
  };

  const handleSaveProfile = async () => {
    if (!currentEmail) return;
    try {
      await userRepo.updateProfile(currentEmail, { name });
      savedName.current = name;
      savedEmail.current = email;
      flash();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to save profile",
        description: error instanceof Error ? error.message : "Could not save your profile.",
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
        description: error instanceof Error ? error.message : "Could not update your PIN.",
      });
    }
  };

  const importAppData = useImportAppData();

  const handleExport = async () => {
    try {
      const payload = await exportAppData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), {
        href: url,
        download: `backup-${new Date().toISOString().split("T")[0]}.json`,
      });
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Export complete", description: "Your data was downloaded as a JSON backup." });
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
    await signOut();
    router.push("/login");
  };

  const handleLogout = async () => {
    await signOut();
    router.push("/login");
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

  const orderedNavItems = navItemOrder?.length
    ? navItemOrder
        .map((href) => primaryNavItems.find((i) => i.href === href))
        .filter(Boolean as unknown as <T>(x: T | undefined) => x is T)
    : primaryNavItems;

  const handleUiScaleChange = (scale: UiScale) => {
    updatePrefs.mutate({ uiScale: scale });
  };

  const handleColorChange = (oklchValue: string) => {
    updatePrefs.mutate({ primaryColor: oklchValue });
    const root = document.documentElement;
    root.style.setProperty("--primary", oklchValue);
    root.style.setProperty("--ring", oklchValue);
    root.style.setProperty("--accent", oklchValue);
    root.style.setProperty("--sidebar-primary", oklchValue);
    root.style.setProperty("--sidebar-ring", oklchValue);
    root.style.setProperty("--chart-1", oklchValue);
  };

  return (
    <div className="flex flex-col h-full px-4 pt-4 lg:px-6 lg:pt-6 overflow-hidden">
      <PageHeader
        title="Settings"
        description="Manage your account and preferences"
      />

      <div
        className={`flex-1 overflow-y-auto no-scrollbar ${isMobile ? "pb-24" : "pb-4"}`}
      >
        <div className="space-y-6 max-w-2xl pt-4">
          <ProfileSection
            name={name}
            email={email}
            onNameChange={setName}
            onEmailChange={setEmail}
            onSave={handleSaveProfile}
            canSave={!!currentEmail && isProfileDirty}
            id="profile"
          />

          <AppearanceSection
            theme={theme}
            currency={currency}
            primaryColor={primaryColor}
            uiScale={uiScale}
            navOrderedItems={orderedNavItems}
            navShowLabels={navShowLabels}
            onThemeChange={handleThemeChange}
            onCurrencyChange={(v) => updatePrefs.mutate({ currency: v })}
            onColorChange={handleColorChange}
            onUiScaleChange={handleUiScaleChange}
            onNavReorder={(hrefs) => updatePrefs.mutate({ navItemOrder: hrefs })}
            onNavShowLabelsChange={(val) => updatePrefs.mutate({ navShowLabels: val })}
            colorPresets={colorPresets}
            id="appearance"
          />

          <NotificationsSection
            notifications={notifications}
            rememberMe={rememberMe}
            onNotificationsChange={setNotifications}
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
