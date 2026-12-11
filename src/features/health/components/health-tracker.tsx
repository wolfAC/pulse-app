"use client";

import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { useMobileContext } from "@/contexts/mobile-context";
import { useEmptyStateVisible } from "@/hooks/useEmptyStateVisible";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { HealthLogs } from "./health-logs";
import { HealthOverview } from "./health-overview";
import { MedicinesSection } from "./medicines-section";
import { WorkoutsSection } from "./workouts-section";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { useHealth } from "@/features/health/hooks/queries";
import { HealthTrackerSkeleton } from "./health-tracker-skeleton";

const ADD_ROUTES = {
  vitals: "/health/vital/add",
  workouts: "/health/workout/add",
  medicines: "/health/medicine/add",
} as const;

export function HealthTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const searchParams = useSearchParams();
  const { isMobile } = useMobileContext();
  // The empty state has its own add button, so skip the FAB while it shows.
  const hasEmptyState = useEmptyStateVisible();
  const currentEmail = useCurrentEmail();
  const isLoading = isNavigating;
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
        <div className="flex items-center gap-3 min-w-0 lg:shrink-0">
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
          {isMobile === false && (
            <Button
              onClick={() => {
                const href = ADD_ROUTES[activeTab as keyof typeof ADD_ROUTES];
                if (href) navigate(href);
              }}
              disabled={isLoading || activeTab === "analytics"}
              className="gap-2 min-w-35"
              data-cy="health-add-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="size-4" aria-hidden="true" />
                  Add New
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-dock" : "pb-4"}`}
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
          <div className="size-full overflow-hidden">
            <HealthLogs userEmail={currentEmail} isLoading={isLoading} />
          </div>
          <div className="size-full overflow-hidden">
            <WorkoutsSection userEmail={currentEmail} isLoading={isLoading} />
          </div>
          <div className="size-full overflow-hidden">
            <MedicinesSection userEmail={currentEmail} isLoading={isLoading} />
          </div>
          <div className="size-full overflow-hidden">
            <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
              <HealthOverview userEmail={currentEmail} isLoading={isLoading} />
            </FeatureGate>
          </div>
        </TabbedCarousel>
      </div>

      {/* FAB — mobile only */}
      {isMobile === true && activeTab !== "analytics" && !hasEmptyState && (
        <Button
          onClick={() => {
            const href = ADD_ROUTES[activeTab as keyof typeof ADD_ROUTES];
            if (href) navigate(href);
          }}
          disabled={isLoading}
          size="icon"
          className="fixed fab-above-dock right-4 size-14 rounded-2xl shadow-float z-50 [&_svg]:size-6"
          aria-label="Add health entry"
        >
          {isLoading ? (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus className="size-6" />
          )}
        </Button>
      )}
    </div>
  );
}
