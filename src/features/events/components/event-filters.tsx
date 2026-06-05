import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Filter, Search } from "lucide-react";
import { EVENT_CATEGORIES } from "../constants";
import { EventCategory } from "../types";

interface EventFiltersProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  selectedCategory: EventCategory | "all";
  onCategoryChange: (val: EventCategory | "all") => void;
  selectedTag: string | "all";
  onTagChange: (val: string | "all") => void;
  availableTags: string[];
}

export const EventFilters = ({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedTag,
  onTagChange,
  availableTags,
}: EventFiltersProps) => {
  return (
    <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between bg-secondary/30 rounded-2xl border border-border/50">
      <div className="relative flex-1 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          placeholder="Search events..."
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
            onValueChange={(val) =>
              onCategoryChange(val as EventCategory | "all")
            }
          >
            <SelectTrigger className="h-9 w-35 bg-background">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {EVENT_CATEGORIES.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Select value={selectedTag} onValueChange={(val) => onTagChange(val)}>
          <SelectTrigger className="h-9 w-30 bg-background">
            <SelectValue placeholder="Tag" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Tags</SelectItem>
            {availableTags.map((tag) => (
              <SelectItem key={tag} value={tag}>
                #{tag}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};
