"use client";

import { PageHeader } from "@/components/ui/page-header";
import { typedDb } from "@/db/dexie";
import { primaryNavItems } from "@/features/navigation/constants";
import { usePremium } from "@/features/premium/hooks/usePremium";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { auth } from "@/lib/firebase/firebase";
import { useAuth } from "@/providers/AuthProvider";
import { userRepo } from "@/repositories/userRepo";
import { useMobileContext } from "@/src/contexts/mobile-context";
import { RootState, store } from "@/store";
import { AppState } from "@/store/rootReducer";
import {
  setCurrency,
  setNavItemOrder,
  setNavShowLabels,
  setPersonalColor,
  setPrimaryColor,
  setTheme,
  setUiScale,
  setWorkColor,
  togglePremiumModal,
  type Theme,
  type UiScale,
} from "@/store/slices/app";
import { logout } from "@/store/slices/auth";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
} from "firebase/auth";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppearanceSection } from "./sections/appearance-section";
import { DangerZoneSection } from "./sections/danger-zone-section";
import { DataManagementSection } from "./sections/data-management-section";
import { NotificationsSection } from "./sections/notifications-section";
import { PlanSection } from "./sections/plan-section";
import { ProfileSection } from "./sections/profile-section";
import { SecuritySection } from "./sections/security-section";

export function SettingsPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  // ── redux state ──────────────────────────────────────────────────────────
  const theme = useSelector((state: RootState) => state.app.theme);
  const currency = useSelector((state: RootState) => state.app.currency);
  const currentEmail = useCurrentEmail();
  const { user } = useAuth();
  const { isMobile } = useMobileContext();
  const { premiumStatus } = usePremium();

  const { setTheme: setNextTheme } = useTheme();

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

  // ── handlers ──────────────────────────────────────────────────────────────
  const { signOut } = useAuth();
  const handleThemeChange = (value: Theme) => {
    dispatch(setTheme(value));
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

  const handleExport = () => {
    const state = store.getState();
    const blob = new Blob([JSON.stringify(state, null, 2)], {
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
    flash();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string) as AppState;
        dispatch({ type: "IMPORT_STATE", payload: parsed });
        flash();
      } catch (error) {
        toast({
          variant: "destructive",
          title: "Import failed",
          description:
            error instanceof Error
              ? error.message
              : "The selected file is not a valid backup.",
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
      dispatch(logout());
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
      dispatch(logout());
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

  const primaryColor = useSelector(
    (state: RootState) => state.app.primaryColor,
  );
  const workColor = useSelector((state: RootState) => state.app.workColor);
  const personalColor = useSelector(
    (state: RootState) => state.app.personalColor,
  );
  const activeContext = useSelector(
    (state: RootState) => state.app.activeContext,
  );

  const uiScale = useSelector((state: RootState) => state.app.uiScale);
  const navItemOrder = useSelector(
    (state: RootState) => state.app.navItemOrder,
  );
  const navShowLabels = useSelector(
    (state: RootState) => state.app.navShowLabels,
  );

  const orderedNavItems = navItemOrder?.length
    ? navItemOrder
        .map((href) => primaryNavItems.find((i) => i.href === href))
        .filter(Boolean as unknown as <T>(x: T | undefined) => x is T)
    : primaryNavItems;

  const handleUiScaleChange = (scale: UiScale) => {
    dispatch(setUiScale(scale));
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
    dispatch(setPrimaryColor(oklchValue));
    const effective =
      activeContext === "work"
        ? workColor
        : activeContext === "personal"
          ? personalColor
          : oklchValue;
    applyColorVars(effective, workColor, personalColor);
  };

  const handleWorkColorChange = (oklchValue: string) => {
    dispatch(setWorkColor(oklchValue));
    const effective =
      activeContext === "work"
        ? oklchValue
        : activeContext === "personal"
          ? personalColor
          : primaryColor;
    applyColorVars(effective, oklchValue, personalColor);
  };

  const handlePersonalColorChange = (oklchValue: string) => {
    dispatch(setPersonalColor(oklchValue));
    const effective =
      activeContext === "personal"
        ? oklchValue
        : activeContext === "work"
          ? workColor
          : primaryColor;
    applyColorVars(effective, workColor, oklchValue);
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
            email={currentEmail}
            onNameChange={setName}
            onSave={handleSaveProfile}
            canSave={!!currentEmail && isProfileDirty}
            id="profile"
          />

          <PlanSection
            premiumStatus={premiumStatus}
            onUpgrade={() => dispatch(togglePremiumModal(true))}
            id="plan"
          />

          <AppearanceSection
            theme={theme}
            currency={currency}
            primaryColor={primaryColor}
            workColor={workColor}
            personalColor={personalColor}
            uiScale={uiScale ?? "comfortable"}
            navOrderedItems={orderedNavItems}
            navShowLabels={navShowLabels ?? true}
            onThemeChange={handleThemeChange}
            onCurrencyChange={(v) => dispatch(setCurrency(v))}
            onColorChange={handleColorChange}
            onWorkColorChange={handleWorkColorChange}
            onPersonalColorChange={handlePersonalColorChange}
            onUiScaleChange={handleUiScaleChange}
            onNavReorder={(hrefs) => dispatch(setNavItemOrder(hrefs))}
            onNavShowLabelsChange={(val) => dispatch(setNavShowLabels(val))}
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
