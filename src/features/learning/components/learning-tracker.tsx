"use client";
import * as React from "react";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setLoading } from "@/store/slices/app";
import { useLearningItems } from "@/features/learning/hooks/useLearningItems";
import { useLearningStats } from "@/features/learning/hooks/useLearningStats";
import { useLearningSearch } from "@/features/learning/hooks/useLearningSearch";
import { LearningCard } from "./learning-card";
import { LearningTypeTabs } from "./learning-type-tabs";
import { LearningStats } from "./learning-stats";
import { LearningEmptyState } from "./learning-empty-state";
import { learningRepo } from "@/repositories/learningRepo";
import { LearningItemType } from "@/features/learning/types";

export function LearningTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<string>("all");
  const [stats, setStats] = useState<any>(null);

  const items = useLearningItems();
  const { fetchStats } = useLearningStats();
  const searchedItems = useLearningSearch(items, searchQuery);

  React.useEffect(() => {
    fetchStats().then(setStats);
  }, [items, fetchStats]);

  const handleEditItem = (item: any) => {
    dispatch(setLoading(true));
    router.push(`/learning/learning/edit/${item.id}`);
  };

  const handleDeleteItem = async (id: string) => {
    await learningRepo.softDelete(id);
  };

  const handleAddItem = () => {
    dispatch(setLoading(true));
    router.push("/learning/learning/add");
  };

  const filteredItems = searchedItems?.filter((item) => {
    if (activeTab === "all") return true;
    return item.type === activeTab;
  }) || [];

  const counts = (stats || {})[ 'byType' ] || {};
  // Add "all" count
  const finalCounts = {
    all: items?.length || 0,
    ...counts,
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold tracking-tight">Learning Tracker</h1>
          <Button onClick={handleAddItem} className="gap-2">
            <Plus className="size-4" />
            Add Item
          </Button>
        </div>

        <LearningStats stats={stats || { totalItems: 0, completedItems: 0, inProgressItems: 0, byType: {} } as any} />

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Search learning items..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <LearningTypeTabs
          value={activeTab}
          onValueChange={setActiveTab}
          counts={finalCounts}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredItems.length === 0 ? (
          <div className="col-span-full">
            <LearningEmptyState
              icon={GraduationCap}
              title="No items found"
              description="Start tracking your learning journey by adding your first item!"
              action={{
                label: "Add Item",
                onClick: handleAddItem,
              }}
            />
          </div>
        ) : (
          filteredItems.map((item) => (
            <LearningCard
              key={item.id}
              item={item}
              onEdit={handleEditItem}
              onDelete={handleDeleteItem}
            />
          ))
        )}
      </div>
    </div>
  );
}
