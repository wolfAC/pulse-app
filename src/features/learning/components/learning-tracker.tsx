"use client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { Input } from "@/components/ui/input";
import { useMobileContext } from "@/contexts/mobile-context";
import { useLearningItems } from "@/features/learning/hooks/useLearningItems";
import { useLearningSearch } from "@/features/learning/hooks/useLearningSearch";
import { learningRepo } from "@/repositories/learningRepo";
import { toast } from "@/hooks/use-toast";
import { setLoading } from "@/store/slices/app";
import { GraduationCap, Plus, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { LearningCard } from "./learning-card";
import { LearningItem } from "../types";
import { LearningTrackerSkeleton } from "./learning-tracker-skeleton";
import { useAppLoading } from "@/hooks/use-app-loading";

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
  custom: "Custom",
};

export function LearningTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { isMobile } = useMobileContext();
  const isLoading = useAppLoading();
  const [activeTab, setActiveTab] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const allItems = useLearningItems();
  const activeContext = useSelector((state: RootState) => state.app.activeContext);
  const items = activeContext === "all" ? allItems : (allItems ?? []).filter((i) => (i.context ?? "personal") === activeContext);
  const visibleItems = useLearningSearch(items, searchQuery);

  const handleEditItem = (item: LearningItem) => {
    dispatch(setLoading(true));
    router.push(`/learning/edit/${item.id}`);
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await learningRepo.softDelete(id);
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
    dispatch(setLoading(true));
    router.push("/learning/add");
  };

  const tabConfigs = useMemo(() => {
    const presentTypes = [...new Set((items || []).map((i) => i.type))];
    return [
      { value: "all", label: `All (${items?.length || 0})` },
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
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative w-full max-w-[180px] shrink-0">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items..."
              className="h-8 pl-8 pr-7 text-sm"
              aria-label="Search learning items"
              data-cy="learning-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <div className="overflow-x-auto no-scrollbar">
            <NavTabs
              value={activeTab}
              onValueChange={setActiveTab}
              tabs={tabConfigs}
              fullWidthOnMobile={false}
            />
          </div>
          {isMobile === false && (
            <Button onClick={handleAddItem} disabled={isLoading} className="gap-2 shrink-0">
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
      </div>

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-24" : "pb-4"}`}
      >
        <TabbedCarousel
          value={activeTab}
          onValueChange={setActiveTab}
          tabs={tabConfigs}
        >
          {tabConfigs.map((tab) => {
            const tabItems =
              tab.value === "all"
                ? visibleItems
                : visibleItems.filter((i) => i.type === tab.value);

            return (
              <div key={tab.value} className="h-full w-full overflow-y-auto no-scrollbar">
                {tabItems.length === 0 ? (
                  <EmptyState
                    icon={GraduationCap}
                    title={searchQuery ? "No matching items" : "No items found"}
                    description={
                      searchQuery
                        ? "No learning items match your search."
                        : "Start tracking your learning journey by adding your first item!"
                    }
                    isLoading={isLoading}
                    action={
                      searchQuery
                        ? undefined
                        : { label: "Add Item", onClick: handleAddItem }
                    }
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
