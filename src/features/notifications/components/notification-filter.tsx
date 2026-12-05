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
  selectedStatus: "all" | "unread" | "read";
  onStatusChange: (val: "all" | "unread" | "read") => void;
  selectedCategory: NotificationCategory | "all";
  onCategoryChange: (val: NotificationCategory | "all") => void;
  selectedPriority: "low" | "medium" | "high" | "all";
  onPriorityChange: (val: "low" | "medium" | "high" | "all") => void;
}

export const NotificationFilters = ({
  selectedStatus,
  onStatusChange,
  selectedCategory,
  onCategoryChange,
  selectedPriority,
  onPriorityChange,
}: NotificationFiltersProps) => {
  return (
    <div className="relative">
      {/* Edge-fade affordance hinting that the Priority filter can be scrolled into view */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 bottom-4 z-10 w-6 bg-gradient-to-l from-background to-transparent"
      />
      <div className="flex items-center gap-2 pb-4 overflow-x-auto no-scrollbar">
        <Select
          value={selectedStatus}
          onValueChange={(val) => onStatusChange(val as "all" | "unread" | "read")}
        >
          <SelectTrigger aria-label="Filter by status" data-active={selectedStatus !== "all"} className="h-8 data-[size=default]:h-9 w-36 shrink-0 text-xs">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="unread">Unread</SelectItem>
            <SelectItem value="read">Read</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={selectedCategory}
          onValueChange={(val) =>
            onCategoryChange(val as NotificationCategory | "all")
          }
        >
          <SelectTrigger aria-label="Filter by category" data-active={selectedCategory !== "all"} className="h-8 data-[size=default]:h-9 w-36 shrink-0 text-xs">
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
          <SelectTrigger aria-label="Filter by priority" data-active={selectedPriority !== "all"} className="h-8 data-[size=default]:h-9 w-32 shrink-0 text-xs">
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
    </div>
  );
};
