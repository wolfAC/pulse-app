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
import { ResponsiveDialog, ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import {
  ReviewDialogProps,
  ReviewFormData,
  ReviewMetrics,
} from "@/features/performance/types";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  generateReviewKey,
  isDuplicateReview,
} from "@/lib/validation/duplicate-checks/review.validator";
import { reviewSchema } from "@/lib/validation/schemas/review.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";
import { metricIcons, metricLabels, periodTabs } from "../constants";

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

function ReviewDialogInner({
  open,
  onOpenChange,
  review,
  onSave,
  currentEmail,
}: ReviewDialogProps) {
  const { toast } = useToast();
  const isEditing = !!review;

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { isValid, isSubmitting, errors },
  } = useForm<ReviewFormData>({
    resolver: zodResolver(reviewSchema),
    defaultValues: review
      ? {
          createdAt: review.createdAt,
          period: review.period,
          metrics: review.metrics,
          highlights: review.highlights,
          blockers: review.blockers,
          improvements: review.improvements,
          notes: review.notes || "",
        }
      : {
          createdAt: Date.now(),
          period: "daily",
          metrics: {
            productivity: 75,
            quality: 75,
            communication: 75,
            learning: 75,
          },
          highlights: [],
          blockers: [],
          improvements: [],
          notes: "",
        },
    mode: "onChange",
  });

  const [newHighlight, setNewHighlight] = useState("");
  const [newBlocker, setNewBlocker] = useState("");
  const [newImprovement, setNewImprovement] = useState("");

  const highlights = watch("highlights") ?? [];
  const blockers = watch("blockers") ?? [];
  const improvements = watch("improvements") ?? [];

  const handleAddItem = (
    type: "highlight" | "blocker" | "improvement",
    value: string,
    setValueLocal: (v: string) => void,
  ) => {
    if (!value.trim()) return;
    const field =
      type === "highlight"
        ? "highlights"
        : type === "blocker"
          ? "blockers"
          : "improvements";
    const current = watch(field) ?? [];
    setValue(field, [...current, value.trim()]);
    setValueLocal("");
  };

  const handleRemoveItem = (
    type: "highlight" | "blocker" | "improvement",
    index: number,
  ) => {
    const field =
      type === "highlight"
        ? "highlights"
        : type === "blocker"
          ? "blockers"
          : "improvements";
    const current = watch(field) ?? [];
    setValue(
      field,
      current.filter((_, i) => i !== index),
    );
  };

  const onSubmit: SubmitHandler<ReviewFormData> = async (data) => {
    if (!currentEmail) return;

    if (!isEditing) {
      const key = generateReviewKey(data.period, new Date(data.createdAt).toISOString().split("T")[0]);
      const isDup = await isDuplicateReview(key);
      if (isDup) {
        toast({
          variant: "destructive",
          title: "Duplicate Record",
          description: "A review for this period and date already exists.",
        });
        return;
      }
    }

    if (onSave) {
      await onSave({
        ...data,
        userEmail: currentEmail,
        notes: data.notes || undefined,
      });
    } else {
      throw new Error("onSave handler is required for ReviewDialog");
    }
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {isEditing ? "Edit Review" : "Add Performance Review"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update your performance details and reflect on your progress."
              : "Record your performance, track progress, and note key improvements."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Date</Label>
              <Controller
                control={control}
                name="createdAt"
                render={({ field }) => (
                  <div className="space-y-1">
                    <Input
                      {...field}
                      data-cy="review-date-input"
                      className="h-11.25"
                      type="date"
                      value={new Date(field.value).toISOString().split("T")[0]}
                      onChange={(e) =>
                        field.onChange(new Date(e.target.value).getTime())
                      }
                    />
                    {errors.createdAt && (
                      <p className="text-xs text-destructive">
                        {errors.createdAt.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label>Period</Label>
              <Controller
                control={control}
                name="period"
                render={({ field }) => (
                  <div className="space-y-1">
                    <NavTabs
                      data-cy="review-period-tabs"
                      value={field.value}
                      onValueChange={field.onChange}
                      tabs={periodTabs}
                      fullWidthOnMobile
                    />
                    {errors.period && (
                      <p className="text-xs text-destructive">
                        {errors.period.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>
          </div>

          <div className="space-y-4">
            <Label>Performance Metrics</Label>
            {(Object.keys(metricLabels) as Array<keyof ReviewMetrics>).map(
              (key) => {
                const Icon = metricIcons[key];
                return (
                  <div key={key} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        {metricLabels[key]}
                      </div>
                      <Controller
                        control={control}
                        name={`metrics.${key}`}
                        render={({ field }) => (
                          <span className="text-sm font-medium">
                            {field.value}%
                          </span>
                        )}
                      />
                    </div>
                    <Controller
                      control={control}
                      name={`metrics.${key}`}
                      render={({ field }) => (
                        <Slider
                          value={[field.value]}
                          onValueChange={([value]) => field.onChange(value)}
                          max={100}
                          step={5}
                          className="w-full"
                        />
                      )}
                    />
                  </div>
                );
              },
            )}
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
            <Controller
              control={control}
              name="notes"
              render={({ field }) => (
                <div className="space-y-1">
                  <Textarea
                    {...field}
                    placeholder="Any additional notes..."
                    rows={3}
                  />
                  {errors.notes && (
                    <p className="text-xs text-destructive">
                      {errors.notes.message}
                    </p>
                  )}
                </div>
              )}
            />
          </div>
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={!isValid || isSubmitting}
            data-cy="review-save-button"
          >
            {isEditing ? "Save Changes" : "Add Review"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function ReviewDialog(props: ReviewDialogProps) {
  return <ReviewDialogInner key={props.review?.id ?? "new"} {...props} />;
}
