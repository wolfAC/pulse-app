"use client";

import { Button } from "@/components/ui/button";
import { DateFilter } from "@/components/ui/date-filter";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import {
  ReviewDialogProps,
  ReviewFormData,
  ReviewMetrics,
} from "@/features/performance/types";
import { cn } from "@/lib/utils";
import { reviewSchema } from "@/lib/validation/schemas/review.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { metricIcons, metricLabels, periodTabs, WORK_METRICS, PERSONAL_METRICS } from "../constants";
import { ContextPicker } from "@/components/ui/context-picker";

const ItemInput = ({
  label,
  value,
  onChange,
  onAdd,
  items,
  onRemove,
  type,
  labelClass,
  chipClass,
  inputClass,
  dataCy,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onAdd: () => void;
  items: string[];
  onRemove: (index: number) => void;
  type: string;
  labelClass: string;
  chipClass: string;
  inputClass: string;
  dataCy?: string;
}) => {
  const inputId = `review-${type}-input`;
  return (
  <div className="space-y-2" data-cy={dataCy}>
    <Label htmlFor={inputId} className={cn("font-semibold text-xs uppercase tracking-wide", labelClass)}>{label}</Label>
    <div className="flex gap-2">
      <Input
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Add ${type}...`}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onAdd())}
        className={cn("flex-1", inputClass)}
      />
      <Button type="button" size="icon" variant="outline" onClick={onAdd} aria-label={`Add ${type}`}>
        <Plus className="h-4 w-4" />
      </Button>
    </div>
    {items.length > 0 && (
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, idx) => (
          <span
            key={idx}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
              chipClass,
            )}
          >
            {item}
            <button
              type="button"
              onClick={() => onRemove(idx)}
              className="opacity-60 hover:opacity-100 transition-opacity"
              aria-label={`Remove ${item}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
    )}
  </div>
  );
};

function ReviewDialogInner({
  open,
  onOpenChange,
  review,
  onSave,
  currentEmail,
}: ReviewDialogProps) {
  const isEditing = !!review;
  const activeContext = useSelector((state: RootState) => state.app.activeContext);
  const defaultContext = (review?.context ?? (activeContext === "all" ? "work" : activeContext)) as "work" | "personal";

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
          context: (review.context as "work" | "personal" | undefined) ?? "work",
          metrics: review.metrics,
          highlights: review.highlights,
          blockers: review.blockers,
          improvements: review.improvements,
          notes: review.notes || "",
        }
      : {
          createdAt: Date.now(),
          period: "daily",
          context: defaultContext,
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

  const reviewContext = watch("context") ?? "work";
  const activeMetrics = reviewContext === "personal" ? PERSONAL_METRICS : WORK_METRICS;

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

    if (onSave) {
      await onSave({
        ...data,
        userEmail: currentEmail,
        notes: data.notes || undefined,
      });
    } else {
      throw new Error("onSave handler is required for ReviewDialog");
    }
    onOpenChange?.(false);
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {isEditing ? "Edit Review" : "Add Performance Review"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update your performance details and reflect on your progress."
              : "Record your performance, track progress, and note key improvements."}
          </DialogDescription>
        </ResponsiveDialogHeader>

        <form id="review-dialog-form" onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          <div className="space-y-2">
            <Label>Context</Label>
            <Controller
              control={control}
              name="context"
              render={({ field }) => (
                <ContextPicker
                  value={field.value as "work" | "personal" | undefined}
                  onChange={(ctx) => {
                    field.onChange(ctx);
                    const defaults = ctx === "personal"
                      ? { wellbeing: 75, creativity: 75, relationships: 75, fitness: 75 }
                      : { productivity: 75, quality: 75, communication: 75, learning: 75 };
                    setValue("metrics", defaults);
                  }}
                />
              )}
            />
          </div>

          {/* Date + Period — single row */}
          <div className="flex items-end gap-3">
            <div className="space-y-2 flex-1">
              <Label>Date</Label>
              <Controller
                control={control}
                name="createdAt"
                render={({ field }) => (
                  <div className="space-y-1">
                    <DateFilter
                      value={new Date(field.value).toISOString().split("T")[0]}
                      onChange={(v) => field.onChange(new Date(v).getTime())}
                      dataCy="review-date-input"
                    />
                    {errors.createdAt && field.value && (
                      <p
                        id="createdAt-error"
                        role="alert"
                        className="text-xs text-destructive"
                      >
                        {errors.createdAt.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>
            <div className="space-y-2 w-36">
              <Label>Period</Label>
              <Controller
                control={control}
                name="period"
                render={({ field }) => (
                  <div className="space-y-1">
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger
                        data-cy="review-period-tabs"
                        className="w-full"
                        aria-invalid={!!errors.period && !!field.value}
                        aria-describedby={
                          errors.period && field.value ? "period-error" : undefined
                        }
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {periodTabs.map((p) => (
                          <SelectItem key={p.value} value={p.value}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.period && field.value && (
                      <p
                        id="period-error"
                        role="alert"
                        className="text-xs text-destructive"
                      >
                        {errors.period.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>
          </div>

          {/* Performance Metrics */}
          <div className="space-y-3" role="group" aria-labelledby="metrics-group-label">
            <Label id="metrics-group-label">Performance Metrics</Label>
            {activeMetrics.map((key) => {
              const Icon = metricIcons[key];
              return (
                <Controller
                  key={key}
                  control={control}
                  name={`metrics.${key}`}
                  render={({ field }) => {
                    const score = field.value ?? 75;
                    const scoreColor =
                      score >= 80
                        ? "text-success bg-success/10 border-success/20"
                        : score >= 60
                          ? "text-warning bg-warning/10 border-warning/20"
                          : "text-destructive bg-destructive/10 border-destructive/20";
                    return (
                      <div className="rounded-lg border bg-muted/30 px-3 py-2.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <div className="flex size-6 items-center justify-center rounded-md bg-background border">
                              <Icon className="size-3.5 text-muted-foreground" />
                            </div>
                            {metricLabels[key]}
                          </div>
                          <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full border", scoreColor)}>
                            {score}%
                          </span>
                        </div>
                        <Slider
                          value={[score]}
                          onValueChange={([v]) => field.onChange(v)}
                          max={100}
                          step={5}
                          className="w-full"
                          aria-label={`${metricLabels[key]} score`}
                        />
                      </div>
                    );
                  }}
                />
              );
            })}
          </div>

          <ItemInput
            label="Highlights"
            value={newHighlight}
            onChange={setNewHighlight}
            onAdd={() => handleAddItem("highlight", newHighlight, setNewHighlight)}
            items={highlights}
            onRemove={(idx) => handleRemoveItem("highlight", idx)}
            type="highlight"
            labelClass="text-success"
            chipClass="bg-success/10 text-success border-success/25"
            inputClass="border-success/30 focus:ring-success/40"
            dataCy="review-highlight-section"
          />

          <ItemInput
            label="Blockers"
            value={newBlocker}
            onChange={setNewBlocker}
            onAdd={() => handleAddItem("blocker", newBlocker, setNewBlocker)}
            items={blockers}
            onRemove={(idx) => handleRemoveItem("blocker", idx)}
            type="blocker"
            labelClass="text-destructive"
            chipClass="bg-destructive/10 text-destructive border-destructive/25"
            inputClass="border-destructive/30 focus:ring-destructive/40"
            dataCy="review-blocker-section"
          />

          <ItemInput
            label="Areas for Improvement"
            value={newImprovement}
            onChange={setNewImprovement}
            onAdd={() => handleAddItem("improvement", newImprovement, setNewImprovement)}
            items={improvements}
            onRemove={(idx) => handleRemoveItem("improvement", idx)}
            type="improvement"
            labelClass="text-warning"
            chipClass="bg-warning/10 text-warning border-warning/25"
            inputClass="border-warning/30 focus:ring-warning/40"
            dataCy="review-improvement-section"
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
                    data-cy="review-notes-input"
                    aria-invalid={!!errors.notes && !!field.value}
                    aria-describedby={
                      errors.notes && field.value ? "notes-error" : undefined
                    }
                  />
                  {errors.notes && field.value && (
                    <p
                      id="notes-error"
                      role="alert"
                      className="text-xs text-destructive"
                    >
                      {errors.notes.message}
                    </p>
                  )}
                </div>
              )}
            />
          </div>
        </form>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange?.(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="review-dialog-form"
            className="flex-1"
            disabled={!isValid || isSubmitting}
            data-cy="review-save-button"
          >
            {isSubmitting && "Saving..."}
            {!isSubmitting && "Save"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function ReviewDialog(props: ReviewDialogProps) {
  return <ReviewDialogInner key={props.review?.id ?? "new"} {...props} />;
}
