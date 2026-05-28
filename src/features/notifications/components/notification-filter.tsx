"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Filter, Search } from "lucide-react";
import { NotificationCategory } from "../types";

interface NotificationFiltersProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  selectedCategory: NotificationCategory | "all";
  onCategoryChange: (val: NotificationCategory | "all") => void;
  selectedPriority: "low" | "medium" | "high" | "all";
  onPriorityChange: (val: "low" | "medium" | "high" | "all") => void;
  unreadOnly: boolean;
  onUnreadToggle: (val: boolean) => void;
}

export const NotificationFilters = ({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedPriority,
  onPriorityChange,
  unreadOnly,
  onUnreadToggle,
}: NotificationFiltersProps) => {
  return (
    <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between bg-secondary/30 rounded-2xl border border-border/50">
      <div className="relative flex-1 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          placeholder="Search notifications..."
          className="pl-9 h-10 bg-background"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <Filter className="size-4 text-muted-foreground" />
          <Select
            value={selectedCategory}
            onValueChange={(val) => onCategoryChange(val as NotificationCategory | "all")}
          >
            <SelectTrigger className="h-9 w-35 bg-background">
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
        </div>

        <Select
          value={selectedPriority}
          onValueChange={(val) => onPriorityChange(val as "low" | "medium" | "high" | "all")}
        >
          <SelectTrigger className="h-9 w-30 bg-background">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priorities</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant={unreadOnly ? "default" : "outline"}
          size="sm"
          className="h-9 px-3 text-xs"
          onClick={() => onUnreadToggle(!unreadOnly)}
        >
          {unreadOnly ? "Show All" : "Unread Only"}
        </Button>
      </div>
    </div>
  );
};
