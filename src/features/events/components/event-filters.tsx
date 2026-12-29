import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FormCard } from "@/components/ui/form-card";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EVENT_CATEGORIES, IMPACT_LEVELS } from "../constants";
import type { EventCategory } from "../types";

interface EventFiltersProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: EventCategory | "all";
  onCategoryChange: (value: EventCategory | "all") => void;
  impact: string;
  onImpactChange: (value: string) => void;
}

export function EventFilters({ open, onOpenChange, category, onCategoryChange, impact, onImpactChange }: EventFiltersProps) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>What to show?</DialogTitle>
          <DialogDescription>Filter events by category and impact.</DialogDescription>
        </ResponsiveDialogHeader>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          <FormCard title="Filters">
            <div>
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => onCategoryChange(v as EventCategory | "all")}>
                <SelectTrigger aria-label="Filter by category"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {EVENT_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Impact</Label>
              <Select value={impact} onValueChange={onImpactChange}>
                <SelectTrigger aria-label="Filter by impact level"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All impacts</SelectItem>
                  {IMPACT_LEVELS.map((l) => <SelectItem key={l.value} value={String(l.value)}>{l.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </FormCard>
        </div>
        <ResponsiveDialogFooter>
          <Button size="lg" icon={<Check aria-hidden="true" />} onClick={() => onOpenChange(false)}>
            Show events
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
