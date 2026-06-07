"use client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { ViewToggle } from "@/components/ui/view-toggle";
import { useMobileContext } from "@/contexts/mobile-context";
import { useLearningItems } from "@/features/learning/hooks/useLearningItems";
import { useLearningSearch } from "@/features/learning/hooks/useLearningSearch";
import { useLearningStats } from "@/features/learning/hooks/useLearningStats";
import { learningRepo } from "@/repositories/learningRepo";
import { setLoading } from "@/store/slices/app";
import { GraduationCap, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { LearningCard } from "./learning-card";
import { LearningTypeTabs } from "./learning-type-tabs";
import { LearningItem, LearningStats as LearningStatsType } from "../types";
import { useAppLoading } from "@/hooks/use-app-loading";

export function LearningTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { isMobile } = useMobileContext();
  const isLoading = useAppLoading();
  const [activeTab, setActiveTab] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [stats, setStats] = useState<LearningStatsType | null>(null);

  const items = useLearningItems();
  const { fetchStats } = useLearningStats();
  const searchedItems = useLearningSearch(items, "") as LearningItem[];

  React.useEffect(() => {
    fetchStats().then(setStats);
  }, [items, fetchStats]);

  const handleEditItem = (item: LearningItem) => {
    dispatch(setLoading(true));
    router.push(`/learning/edit/${item.id}`);
  };

  const handleDeleteItem = async (id: string) => {
    await learningRepo.softDelete(id);
  };

  const handleAddItem = () => {
    dispatch(setLoading(true));
    router.push("/learning/add");
  };

  const filteredItems =
    searchedItems?.filter((item) => {
      if (activeTab === "all") return true;
      return item.type === activeTab;
    }) || [];

  const counts = (stats?.byType || {}) as Record<string, number | { total: number; completed: number }>;
  const finalCounts = {
    all: items?.length || 0,
    ...counts,
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      {/* Sticky top section */}
      <div className="flex flex-col ">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            title="Learning Tracker"
            description="Track your learning journey and resource progress"
          />
          {isMobile === false && (
            <Button
              onClick={handleAddItem}
              disabled={isLoading}
              className="gap-2"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="size-4" />
                  Add Item
                </>
              )}
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-4 lg:p-6">
          <LearningTypeTabs
            value={activeTab}
            onValueChange={setActiveTab}
            counts={finalCounts}
          />
          {isMobile === false && (
            <ViewToggle value={viewMode} onValueChange={setViewMode} />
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
            { value: "all", label: `All (${items?.length || 0})` },
            ...Object.keys(counts).map(type => {
              const countVal = counts[type];
              const displayCount = typeof countVal === "object" ? countVal?.total || 0 : (countVal || 0);
              return {
                value: type,
                label: `${type.charAt(0).toUpperCase() + type.slice(1)} (${displayCount})`
              };
            })
          ]}
        >
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            {filteredItems.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="No items found"
                description="Start tracking your learning journey by adding your first item!"
                isLoading={isLoading}
                action={{
                  label: "Add Item",
                  onClick: handleAddItem,
                }}
              />
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    : "flex flex-col gap-4"
                }
              >
                {filteredItems.map((item) => (
                  <LearningCard
                    key={item.id}
                    item={item}
                    onEdit={handleEditItem}
                    onDelete={handleDeleteItem}
                  />
                ))}
              </div>
            )}
          </div>
        </TabbedCarousel>
      </div>

      {/* FAB — mobile only */}
      {isMobile === true && (
        <Button
          onClick={handleAddItem}
          disabled={isLoading}
          size="icon"
          className="fixed bottom-24 right-4 size-12 rounded-full shadow-lg z-50"
          aria-label="Add item"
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
