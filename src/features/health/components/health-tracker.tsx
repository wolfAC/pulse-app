"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { PlateScreen, type Lead } from "@/components/layout/plate-screen";
import { ScreenSkeleton } from "@/components/ui/screen-skeleton";
import { useHealth } from "@/features/health/hooks/queries";
import { formatDay, formatDuration, toDateStr, weekStart, weightChange, workoutTime } from "@/features/health/utils";
import { useHealthLead } from "@/features/navigation/hooks/use-area-leads";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { areaTab } from "@/lib/area-home";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { PREMIUM_FEATURES } from "@/lib/premium";

import { HealthLogs } from "./health-logs";
import { HealthOverview } from "./health-overview";
import { MedicinesSection } from "./medicines-section";
import { WorkoutsSection } from "./workouts-section";

const TABS = [
  { value: "vitals", label: "Vitals" },
  { value: "workouts", label: "Workouts" },
  { value: "medicines", label: "Medicines" },
  { value: "analytics", label: "Analytics" },
] as const;

type Tab = (typeof TABS)[number]["value"];

const ADD: Record<Tab, { label: string; href: string }> = {
  vitals: { label: "Add value", href: "/health/vital/add" },
  workouts: { label: "Add workout", href: "/health/workout/add" },
  medicines: { label: "Add medicine", href: "/health/medicine/add" },
  analytics: { label: "Add value", href: "/health/vital/add" },
};

/** Each tab says its own number. */
function useTabLead(tab: Tab, userEmail: string | undefined): Lead {
  const base = useHealthLead();
  const { entries, workouts, medicines, medicineLogs } = useHealth({ userEmail });

  if (tab === "workouts") {
    const week = workouts.filter((w) => w.createdAt >= weekStart(Date.now()));
    const minutes = week.reduce((sum, w) => sum + w.duration, 0);
    return {
      value: String(week.length),
      label: `${week.length === 1 ? "workout" : "workouts"} this week`,
      note: week.length ? `${workoutTime(minutes)} in all` : undefined,
    };
  }
  if (tab === "medicines") {
    if (!medicines.length) return { value: "0", label: "medicines set up", progress: 0 };
    const today = toDateStr(new Date());
    const taken = new Set(medicineLogs.filter((l) => l.scheduledDate === today).map((l) => l.medicineId));
    const left = medicines.filter((m) => !taken.has(m.id));
    return {
      value: `${medicines.length - left.length} of ${medicines.length}`,
      label: "taken today",
      note: left.length ? `${left[0].name} still to take` : "All taken",
      progress: (medicines.length - left.length) / medicines.length,
    };
  }
  if (tab === "analytics") {
    const weight = entries.filter((e) => e.type === "weight").sort((a, b) => b.createdAt - a.createdAt)[0];
    if (!weight) return base;
    const day = formatDay(weight.createdAt);
    return { value: `${weight.value} kg`, label: day === "Today" || day === "Yesterday" ? day.toLowerCase() : `on ${day}`, note: weightChange(entries) };
  }
  const sleep = base.label === "of sleep last night";
  if (!sleep || base.progress === undefined) return base;
  const short = Math.round((1 - base.progress) * 8 * 60);
  const amount = Math.abs(short) < 60 ? `${Math.abs(short)} minutes` : formatDuration(Math.abs(short));
  return { ...base, note: short === 0 ? "Right on your goal" : `${amount} ${short > 0 ? "under" : "over"} your goal` };
}

export function HealthTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const searchParams = useSearchParams();
  const userEmail = useCurrentEmail() ?? undefined;
  const pathname = usePathname();
  const [tab, setTab] = useState<Tab>(TABS.find((t) => t.value === areaTab(pathname))?.value ?? "vitals");
  const { isLoading } = useHealth({ userEmail });
  const lead = useTabLead(tab, userEmail);

  useEffect(() => {
    const param = TABS.find((t) => t.value === searchParams.get("tab"));
    if (param) setTab(param.value);
  }, [searchParams]);

  if (isLoading) return <ScreenSkeleton />;

  return (
    <PlateScreen
      lead={lead}
      tabs={TABS}
      value={tab}
      onValueChange={setTab}
      // Vitals lays out its own two columns: the order differs on phones.
      single={tab === "vitals"}
      add={{
        label: ADD[tab].label,
        onClick: () => startNavigation(() => router.push(ADD[tab].href)),
        disabled: isNavigating,
        dataCy: "health",
      }}
    >
      {tab === "vitals" && <HealthLogs userEmail={userEmail} />}
      {tab === "workouts" && <WorkoutsSection userEmail={userEmail} />}
      {tab === "medicines" && <MedicinesSection userEmail={userEmail} />}
      {tab === "analytics" && (
        <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
          <HealthOverview userEmail={userEmail} />
        </FeatureGate>
      )}
    </PlateScreen>
  );
}
