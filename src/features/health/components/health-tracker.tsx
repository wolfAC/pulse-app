"use client";

import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { ViewToggle } from "@/components/ui/view-toggle";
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

export function HealthTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isMobile } = useMobileContext();
  const currentEmail = useCurrentEmail();
  const isLoading = useAppLoading();
  const [activeTab, setActiveTab] = useState("overview");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab && ["overview", "logs", "workouts", "medicines"].includes(tab)) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      {/* Sticky top section */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            title="Health Tracker"
            description="Monitor your daily health metrics and workouts"
          />
          {isMobile === false && (
            <Button
              onClick={() => router.push("/health/entry/add")}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              Add Entry
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-4">
          <NavTabs
            value={activeTab}
            onValueChange={setActiveTab}
            tabs={[
              { value: "overview", label: "Overview" },
              { value: "logs", label: "Logs" },
              { value: "workouts", label: "Workouts" },
              { value: "medicines", label: "Medicines" },
            ]}
          />
          {isMobile === false && activeTab !== "medicines" && (
            <ViewToggle value={viewMode} onValueChange={setViewMode} />
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
        {activeTab === "overview" && (
          <HealthOverview viewMode={viewMode} userEmail={currentEmail} />
        )}
        {activeTab === "logs" && <HealthLogs userEmail={currentEmail} />}
        {activeTab === "workouts" && (
          <WorkoutsSection userEmail={currentEmail} />
        )}
        {activeTab === "medicines" && (
          <MedicinesSection userEmail={currentEmail} />
        )}
      </div>

      {/* FAB — mobile only */}
      {isMobile === true && (
        <Button
          onClick={() => {
            dispatch(setLoading(true));
            router.push("/health/entry/add");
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
