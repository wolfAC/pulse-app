"use client";

import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { useMobileContext } from "@/contexts/mobile-context";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useAppLoading } from "@/hooks/use-app-loading";
import { setLoading } from "@/store/slices/app";
import { Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { HealthLogs } from "./health-logs";
import { HealthOverview } from "./health-overview";
import { MedicinesSection } from "./medicines-section";
import { WorkoutsSection } from "./workouts-section";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { useHealth } from "@/features/health/hooks/useHealth";
import { HealthTrackerSkeleton } from "./health-tracker-skeleton";

export function HealthTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isMobile } = useMobileContext();
  const currentEmail = useCurrentEmail();
  const isLoading = useAppLoading();
  const [activeTab, setActiveTab] = useState("vitals");
  const { isLoading: healthLoading } = useHealth({ userEmail: currentEmail });
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab && ["vitals", "workouts", "medicines", "analytics"].includes(tab)) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  if (healthLoading) return <HealthTrackerSkeleton />;

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      {/* Sticky top section */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4 px-4 pt-4 pb-4 lg:px-6 lg:pt-6 lg:pb-6">
        <PageHeader
          title="Health Tracker"
          description="Monitor your daily health metrics and workouts"
          className="mb-0"
        />
        <div className="flex items-center gap-3 shrink-0">
          <NavTabs
            value={activeTab}
            onValueChange={setActiveTab}
            tabs={[
              { value: "vitals", label: "Vitals" },
              { value: "workouts", label: "Workouts" },
              { value: "medicines", label: "Medicines" },
              { value: "analytics", label: "Analytics" },
            ]}
          />
          {isMobile === false && activeTab !== "analytics" && (
            <Button
              onClick={() => {
                dispatch(setLoading(true));
                if (activeTab === "vitals") router.push("/health/vital/add");
                else if (activeTab === "workouts") router.push("/health/workout/add");
                else if (activeTab === "medicines") router.push("/health/medicine/add");
              }}
              disabled={isLoading}
              className="gap-2"
              data-cy="health-add-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  {activeTab === "workouts"
                    ? "Add Workout"
                    : activeTab === "medicines"
                      ? "Add Medicine"
                      : "Add Vital"}
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-24" : "pb-4"}`}
      >
        <TabbedCarousel
          value={activeTab}
          onValueChange={setActiveTab}
          tabs={[
            { value: "vitals", label: "Vitals" },
            { value: "workouts", label: "Workouts" },
            { value: "medicines", label: "Medicines" },
            { value: "analytics", label: "Analytics" },
          ]}
        >
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <HealthLogs userEmail={currentEmail} isLoading={isLoading} />
          </div>
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <WorkoutsSection userEmail={currentEmail} isLoading={isLoading} />
          </div>
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <MedicinesSection userEmail={currentEmail} isLoading={isLoading} />
          </div>
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
              <HealthOverview userEmail={currentEmail} isLoading={isLoading} />
            </FeatureGate>
          </div>
        </TabbedCarousel>
      </div>

      {/* FAB — mobile only */}
      {isMobile === true && activeTab !== "analytics" && (
        <Button
          onClick={() => {
            dispatch(setLoading(true));
            if (activeTab === "vitals") router.push("/health/vital/add");
            else if (activeTab === "workouts") router.push("/health/workout/add");
            else if (activeTab === "medicines") router.push("/health/medicine/add");
          }}
          disabled={isLoading}
          size="icon"
          className="fixed bottom-24 right-4 size-12 rounded-full shadow-lg z-50"
          aria-label="Add health entry"
        >
          {isLoading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus className="size-6" />
          )}
        </Button>
      )}
    </div>
  );
}
