"use client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { useMobileContext } from "@/contexts/mobile-context";
import { useEmptyStateVisible } from "@/hooks/useEmptyStateVisible";
import { useLearningItems } from "@/features/learning/hooks/queries";
import { useDeleteLearningItem } from "@/features/learning/hooks/mutations";
import { toast } from "@/hooks/use-toast";
import { GraduationCap, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { LearningCard } from "./learning-card";
import { LearningItem } from "../types";
import { isLearningActive, isLearningCompleted } from "../constants";
import { LearningTrackerSkeleton } from "./learning-tracker-skeleton";

const TYPE_LABELS: Record<string, string> = {
  course: "Courses",
  book: "Books",
  certification: "Certs",
  video: "Videos",
  workshop: "Workshops",
  "skill-practice": "Skills",
  drill: "Drills",
  project: "Projects",
  research: "Research",
  "problem-solving": "Problems",
  "architecture-design": "Design",
  podcast: "Podcasts",
  article: "Articles",
  mentoring: "Mentoring",
  custom: "Custom",
};

export function LearningTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const { isMobile } = useMobileContext();
  // The empty state has its own add button, so skip the FAB while it shows.
  const hasEmptyState = useEmptyStateVisible();
  const isLoading = isNavigating;
  const [activeTab, setActiveTab] = useState<string>("active");

  const allItems = useLearningItems();
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const items = activeContext === "all" ? allItems : (allItems ?? []).filter((i) => (i.context ?? "personal") === activeContext);
  const deleteItem = useDeleteLearningItem();

  const handleEditItem = (item: LearningItem) => {
    navigate(`/learning/edit/${item.id}`);
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await deleteItem.mutateAsync(id);
      toast({ title: "Learning item deleted", description: "The learning item has been removed." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete item",
        description: error instanceof Error ? error.message : "Could not delete the learning item.",
      });
    }
  };

  const handleAddItem = () => {
    navigate("/learning/add");
  };

  const tabConfigs = useMemo(() => {
    const presentTypes = [...new Set((items || []).map((i) => i.type))];
    const activeCount = (items || []).filter((i) => isLearningActive(i.status)).length;
    const completedCount = (items || []).filter((i) => isLearningCompleted(i.status)).length;
    return [
      { value: "active", label: `Active (${activeCount})` },
      { value: "completed", label: `Completed (${completedCount})` },
      ...presentTypes.map((type) => ({
        value: type,
        label: `${TYPE_LABELS[type] || type} (${(items || []).filter((i) => i.type === type).length})`,
      })),
    ];
  }, [items]);

  if (items === undefined) return <LearningTrackerSkeleton />;

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      {/* Sticky top section */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4 px-4 pt-4 pb-4 lg:px-6 lg:pt-6 lg:pb-6">
        <PageHeader
          title="Learning Tracker"
          description="Track your learning journey and resource progress"
          className="mb-0"
        />
        <div className="flex items-center gap-3 min-w-0 lg:shrink-0">
          {(items?.length ?? 0) > 0 && (
          <div className="min-w-0 flex-1 overflow-x-auto no-scrollbar lg:flex-none">
            <NavTabs
              value={activeTab}
              onValueChange={setActiveTab}
              tabs={tabConfigs}
              fullWidthOnMobile={tabConfigs.length <= 3}
            />
          </div>
          )}
          {isMobile === false && (
            <Button onClick={handleAddItem} disabled={isLoading} className="gap-2 shrink-0 min-w-35">
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="size-4" />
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
          tabs={tabConfigs}
          swipeable={(items?.length ?? 0) > 0}
        >
          {tabConfigs.map((tab) => {
            const tabItems = (items ?? []).filter((i) =>
              tab.value === "active"
                ? isLearningActive(i.status)
                : tab.value === "completed"
                  ? isLearningCompleted(i.status)
                  : i.type === tab.value,
            );

            return (
              <div key={tab.value} className="size-full overflow-y-auto no-scrollbar">
                {tabItems.length === 0 ? (
                  <EmptyState
                    icon={GraduationCap}
                    centered
                    title="No items found"
                    description="Start tracking your learning journey by adding your first item!"
                    isLoading={isLoading}
                    action={{ label: "Add Item", onClick: handleAddItem }}
                  />
                ) : (
                  <div className="stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {tabItems.map((item) => (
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
            );
          })}
        </TabbedCarousel>
      </div>

      {/* FAB — mobile only */}
      {isMobile === true && !hasEmptyState && (
        <Button
          onClick={handleAddItem}
          disabled={isLoading}
          size="icon"
          className="fixed fab-above-dock right-4 size-14 rounded-2xl shadow-float z-50 [&_svg]:size-6"
          aria-label="Add item"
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
