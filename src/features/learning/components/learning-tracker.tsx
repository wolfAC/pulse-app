"use client";

import { GraduationCap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { PlateScreen, type Lead } from "@/components/layout/plate-screen";
import { EmptyState } from "@/components/ui/empty-state";
import { Block } from "@/components/ui/plate-parts";
import { ScreenSkeleton } from "@/components/ui/screen-skeleton";
import { useLearningItems } from "@/features/learning/hooks/queries";
import { useLearningLead } from "@/features/navigation/hooks/use-area-leads";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { isLearningActive, isLearningCompleted } from "../constants";
import type { LearningItem, LearningItemType } from "../types";
import { LearningRow, measure } from "./learning-card";
import { TYPE_KEYS, TYPES } from "./learning-types";

type TabValue = "active" | "completed" | LearningItemType;

/** The figure of a type's tab: where the furthest item stands, else how many there are. */
function typeLead(type: LearningItemType, items: LearningItem[]): Lead {
  if (type === "certification") {
    const exam = items.filter((i) => i.examDate && i.examDate > Date.now()).sort((a, b) => (a.examDate ?? 0) - (b.examDate ?? 0))[0];
    if (exam?.examDate) {
      const days = Math.ceil((exam.examDate - Date.now()) / 86_400_000);
      return { value: String(days), label: `${days === 1 ? "day" : "days"} to the exam`, note: exam.title };
    }
  }
  const top = items
    .flatMap((item) => {
      const m = measure(item);
      return m ? [{ item, ...m }] : [];
    })
    .sort((a, b) => b.done / b.total - a.done / a.total)[0];
  if (top) {
    const progress = top.done / top.total;
    if (type === "book") return { value: String(top.done), label: `of ${top.total} pages`, note: top.item.title, progress };
    const unit = { course: "hours", drill: "reps", podcast: "minutes" }[type as "course" | "drill" | "podcast"];
    return { value: `${top.done} of ${top.total}`, label: `${unit} of ${top.item.title}`, progress };
  }
  return { value: String(items.length), label: `${(items.length === 1 ? TYPES[type].label : TYPES[type].plural).toLowerCase()} on the go` };
}

function doneLead(items: LearningItem[]): Lead {
  const last = [...items].sort((a, b) => (b.completedDate ?? b.updatedAt) - (a.completedDate ?? a.updatedAt))[0];
  return { value: String(items.length), label: "finished", note: last && `${last.title} was the last` };
}

export function LearningTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const [activeTab, setActiveTab] = useState<TabValue>("active");
  const allItems = useLearningItems();
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const lead = useLearningLead();

  if (allItems === undefined) return <ScreenSkeleton />;

  const items = activeContext === "all" ? allItems : allItems.filter((i) => (i.context ?? "personal") === activeContext);
  // Finished items live under Done, the rest (given up ones too) under their type.
  const open = items.filter((i) => !isLearningCompleted(i.status));
  const types = TYPE_KEYS.filter((type) => open.some((i) => i.type === type));
  const tab: TabValue = activeTab === "active" || activeTab === "completed" || types.includes(activeTab) ? activeTab : "active";
  const tabs: { value: TabValue; label: string; dataCy: string }[] = [
    { value: "active" as const, label: "All" },
    ...types.map((type) => ({ value: type, label: TYPES[type].plural })),
    { value: "completed" as const, label: "Done" },
  ].map((t) => ({ ...t, dataCy: `learning-tab-${t.value}` }));
  const shown =
    tab === "active" ? items.filter((i) => isLearningActive(i.status))
    : tab === "completed" ? items.filter((i) => isLearningCompleted(i.status))
    : open.filter((i) => i.type === tab);
  const add = { label: "Add item", onClick: () => navigate("/learning/add"), disabled: isNavigating, dataCy: "learning" };

  return (
    <PlateScreen
      lead={tab === "active" ? lead : tab === "completed" ? doneLead(shown) : typeLead(tab, shown)}
      tabs={tabs}
      value={tab}
      onValueChange={setActiveTab}
      add={add}
    >
      {shown.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={tab === "completed" ? "Nothing finished yet" : "Nothing on the go"}
          description={tab === "completed" ? "What you finish waits here." : "Add a course, a book or anything else you are learning."}
          action={{ label: "Add item", onClick: add.onClick }}
          isLoading={isNavigating}
        />
      ) : (
        <Block aria-label={tabs.find((t) => t.value === tab)?.label} lifted>
          {shown.map((item) => (
            <LearningRow key={item.id} item={item} onEdit={() => navigate(`/learning/edit/${item.id}`)} />
          ))}
        </Block>
      )}
    </PlateScreen>
  );
}
