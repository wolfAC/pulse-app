"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NotificationCategory } from "../types";

interface NotificationFiltersProps {
  selectedCategory: NotificationCategory | "all";
  onCategoryChange: (val: NotificationCategory | "all") => void;
  selectedPriority: "low" | "medium" | "high" | "all";
  onPriorityChange: (val: "low" | "medium" | "high" | "all") => void;
}

export const NotificationFilters = ({
  selectedCategory,
  onCategoryChange,
  selectedPriority,
  onPriorityChange,
}: NotificationFiltersProps) => {
  return (
    <div className="flex items-center gap-2 pb-4 overflow-x-auto no-scrollbar">
      <Select
        value={selectedCategory}
        onValueChange={(val) =>
          onCategoryChange(val as NotificationCategory | "all")
        }
      >
        <SelectTrigger className="h-8 w-36 shrink-0 text-xs">
          <SelectValue placeholder="Category" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Categories</SelectItem>
          <SelectItem value="goals">Goals</SelectItem>
          <SelectItem value="finance">Finance</SelectItem>
          <SelectItem value="health">Health</SelectItem>
          <SelectItem value="productivity">Productivity</SelectItem>
          <SelectItem value="events">Events</SelectItem>
          <SelectItem value="general">General</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={selectedPriority}
        onValueChange={(val) =>
          onPriorityChange(val as "low" | "medium" | "high" | "all")
        }
      >
        <SelectTrigger className="h-8 w-32 shrink-0 text-xs">
          <SelectValue placeholder="Priority" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Priorities</SelectItem>
          <SelectItem value="low">Low</SelectItem>
          <SelectItem value="medium">Medium</SelectItem>
          <SelectItem value="high">High</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
};
