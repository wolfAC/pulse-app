import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EVENT_CATEGORIES, IMPACT_LEVELS } from "../constants";
import { EventCategory } from "../types";

interface EventFiltersProps {
  selectedCategory: EventCategory | "all";
  onCategoryChange: (val: EventCategory | "all") => void;
  selectedImpact: string | "all";
  onImpactChange: (val: string | "all") => void;
}

export const EventFilters = ({
  selectedCategory,
  onCategoryChange,
  selectedImpact,
  onImpactChange,
}: EventFiltersProps) => {
  return (
    <div className="flex items-center gap-2 pb-4 overflow-x-auto no-scrollbar">
      <Select
        value={selectedCategory}
        onValueChange={(val) => onCategoryChange(val as EventCategory | "all")}
      >
        <SelectTrigger aria-label="Filter by category" data-active={selectedCategory !== "all"} className="h-8 data-[size=default]:h-9 w-36 min-w-0 flex-1 text-xs">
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

      <Select
        value={selectedImpact}
        onValueChange={(val) => onImpactChange(val as string | "all")}
      >
        <SelectTrigger aria-label="Filter by impact level" data-active={selectedImpact !== "all"} className="h-8 data-[size=default]:h-9 w-32 min-w-0 flex-1 text-xs">
          <SelectValue placeholder="Impact Level" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Impacts</SelectItem>
          {IMPACT_LEVELS.map((level) => (
            <SelectItem key={level.value} value={String(level.value)}>
              {level.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
