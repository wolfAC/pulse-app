"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import { ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import {
  Review,
  ReviewMetrics,
  ReviewPeriod,
  metricLabels,
} from "@/features/performance/types";
import { cn } from "@/lib/utils";
import { RootState } from "@/store";
import { Award, BookOpen, MessageSquare, Plus, X, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  review?: Review | null;
  onSave: (review: Omit<Review, "id" | "overallScore">) => void;
}

const metricIcons = {
  productivity: Zap,
  quality: Award,
  communication: MessageSquare,
  learning: BookOpen,
};

const periodTabs = [
  { value: "daily" as const, label: "Daily" },
  { value: "weekly" as const, label: "Weekly" },
  { value: "monthly" as const, label: "Monthly" },
];

const ItemInput = ({
  label,
  value,
  onChange,
  onAdd,
  items,
  onRemove,
  type,
  colorClass,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onAdd: () => void;
  items: string[];
  onRemove: (index: number) => void;
  type: string;
  colorClass: string;
}) => (
  <div className="space-y-2">
    <Label className={colorClass}>{label}</Label>
    <div className="flex gap-2">
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Add ${type}...`}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onAdd())}
        className="flex-1"
      />
      <Button type="button" size="icon" variant="outline" onClick={onAdd}>
        <Plus className="h-4 w-4" />
      </Button>
    </div>
    {items.length > 0 && (
      <div className="flex flex-wrap gap-2">
        {items.map((item, idx) => (
          <span
            key={idx}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs",
              colorClass === "text-accent"
                ? "bg-accent/20"
                : colorClass === "text-destructive"
                  ? "bg-destructive/20"
                  : "bg-primary/20",
            )}
          >
            {item}
            <button
              type="button"
              onClick={() => onRemove(idx)}
              className="hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
    )}
  </div>
);

export function ReviewDialog({
  open,
  onOpenChange,
  review,
  onSave,
}: ReviewDialogProps) {
  const [date, setDate] = useState(new Date().toISOString());
  const [period, setPeriod] = useState<ReviewPeriod>("daily");
  const [metrics, setMetrics] = useState<ReviewMetrics>({
    productivity: 75,
    quality: 75,
    communication: 75,
    learning: 75,
  });
  const [highlights, setHighlights] = useState<string[]>([]);
  const [blockers, setBlockers] = useState<string[]>([]);
  const [improvements, setImprovements] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [newHighlight, setNewHighlight] = useState("");
  const [newBlocker, setNewBlocker] = useState("");
  const [newImprovement, setNewImprovement] = useState("");

  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  useEffect(() => {
    if (review) {
      setDate(review.createdAt);
      setPeriod(review.period);
      setMetrics(review.metrics);
      setHighlights(review.highlights);
      setBlockers(review.blockers);
      setImprovements(review.improvements);
      setNotes(review.notes || "");
      return;
    }
    setDate(new Date().toISOString());
    setPeriod("daily");
    setMetrics({
      productivity: 75,
      quality: 75,
      communication: 75,
      learning: 75,
    });
    setHighlights([]);
    setBlockers([]);
    setImprovements([]);
    setNotes("");
  }, [review, open]);

  const handleAddItem = (
    type: "highlight" | "blocker" | "improvement",
    value: string,
    setValue: (v: string) => void,
  ) => {
    if (!value.trim()) return;
    switch (type) {
      case "highlight":
        setHighlights([...highlights, value.trim()]);
        break;
      case "blocker":
        setBlockers([...blockers, value.trim()]);
        break;
      case "improvement":
        setImprovements([...improvements, value.trim()]);
        break;
    }
    setValue("");
  };

  const handleRemoveItem = (
    type: "highlight" | "blocker" | "improvement",
    index: number,
  ) => {
    switch (type) {
      case "highlight":
        setHighlights(highlights.filter((_, i) => i !== index));
        break;
      case "blocker":
        setBlockers(blockers.filter((_, i) => i !== index));
        break;
      case "improvement":
        setImprovements(improvements.filter((_, i) => i !== index));
        break;
    }
  };

  const handleSave = () => {
    if (!currentEmail) return;
    onSave({
      createdAt: date,
      userEmail: currentEmail,
      period,
      metrics,
      highlights,
      blockers,
      improvements,
      notes: notes || undefined,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        {/* Fixed header */}
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {review ? "Edit Review" : "Add Performance Review"}
          </DialogTitle>
          <DialogDescription>
            {review
              ? "Update your performance details and reflect on your progress."
              : "Record your performance, track progress, and note key improvements."}
          </DialogDescription>
        </DialogHeader>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Date and Period */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                data-cy="review-date-input"
                className="h-11.25"
                type="date"
                value={date.split("T")[0]}
                onChange={(e) =>
                  setDate(new Date(e.target.value).toISOString())
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Period</Label>
              <NavTabs
                data-cy="review-period-tabs"
                value={period}
                onValueChange={setPeriod}
                tabs={periodTabs}
                fullWidthOnMobile
              />
            </div>
          </div>

          {/* Metrics */}
          <div className="space-y-4">
            <Label>Performance Metrics</Label>
            {(Object.keys(metrics) as Array<keyof ReviewMetrics>).map((key) => {
              const Icon = metricIcons[key];
              return (
                <div key={key} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      {metricLabels[key]}
                    </div>
                    <span className="text-sm font-medium">{metrics[key]}%</span>
                  </div>
                  <Slider
                    value={[metrics[key]]}
                    onValueChange={([value]) =>
                      setMetrics({ ...metrics, [key]: value })
                    }
                    max={100}
                    step={5}
                    className="w-full"
                  />
                </div>
              );
            })}
          </div>

          <ItemInput
            label="Highlights"
            value={newHighlight}
            onChange={setNewHighlight}
            onAdd={() =>
              handleAddItem("highlight", newHighlight, setNewHighlight)
            }
            items={highlights}
            onRemove={(idx) => handleRemoveItem("highlight", idx)}
            type="highlight"
            colorClass="text-accent"
          />

          <ItemInput
            label="Blockers"
            value={newBlocker}
            onChange={setNewBlocker}
            onAdd={() => handleAddItem("blocker", newBlocker, setNewBlocker)}
            items={blockers}
            onRemove={(idx) => handleRemoveItem("blocker", idx)}
            type="blocker"
            colorClass="text-destructive"
          />

          <ItemInput
            label="Areas for Improvement"
            value={newImprovement}
            onChange={setNewImprovement}
            onAdd={() =>
              handleAddItem("improvement", newImprovement, setNewImprovement)
            }
            items={improvements}
            onRemove={(idx) => handleRemoveItem("improvement", idx)}
            type="improvement"
            colorClass="text-primary"
          />

          <div className="space-y-2">
            <Label>Additional Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional notes..."
              rows={3}
            />
          </div>
        </div>

        {/* Fixed footer */}
        <DialogFooter className="px-6 py-4 shrink-0 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} data-cy="review-save-button">
            {review ? "Save Changes" : "Add Review"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </Dialog>
  );
}
