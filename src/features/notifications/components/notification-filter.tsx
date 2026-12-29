"use client";

import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { FormCard } from "@/components/ui/form-card";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogDescription, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { capitalizeFirst } from "@/lib/utils";
import { NotificationFilter, NotificationStatus } from "../types";

const STATUSES = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "read", label: "Read" },
] as const satisfies { value: NotificationStatus; label: string }[];
const CATEGORIES = ["all", "goals", "finance", "health", "productivity", "events", "general"] as const;
const PRIORITIES = ["all", "low", "medium", "high"] as const;

interface NotificationFiltersProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: NotificationFilter;
  onChange: (value: NotificationFilter) => void;
}

export function NotificationFilters({ open, onOpenChange, value, onChange }: NotificationFiltersProps) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>Which alerts?</DialogTitle>
          <ResponsiveDialogDescription>Filter by status, category and priority.</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          <Segments label="Filter by status" value={value.status} options={STATUSES} onValueChange={(status) => onChange({ ...value, status })} />
          <FormCard>
            <div>
              <Label>Category</Label>
              <Select value={value.category} onValueChange={(category) => onChange({ ...value, category: category as NotificationFilter["category"] })}>
                <SelectTrigger aria-label="Filter by category"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{capitalizeFirst(c)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={value.priority} onValueChange={(priority) => onChange({ ...value, priority: priority as NotificationFilter["priority"] })}>
                <SelectTrigger aria-label="Filter by priority"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => <SelectItem key={p} value={p}>{capitalizeFirst(p)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </FormCard>
        </div>
        <ResponsiveDialogFooter>
          <Button size="lg" onClick={() => onOpenChange(false)}>Show alerts</Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
