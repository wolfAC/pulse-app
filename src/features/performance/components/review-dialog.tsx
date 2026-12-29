"use client";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ContextPicker } from "@/components/ui/context-picker";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FormCard } from "@/components/ui/form-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import type { ReviewDialogProps, ReviewFormData, ReviewMetrics } from "@/features/performance/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { reviewSchema } from "@/lib/validation/schemas/review.schema";
import { fromLocalDateKey, toLocalDateKey } from "@/utils/date-key";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Plus, X } from "lucide-react";
import { useState } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";
import { metricLabels, periodLabels, periodTabs, WORK_METRICS, PERSONAL_METRICS } from "../constants";
import { formatReviewDate } from "../utils";

/** A list of short lines: type one, press enter. */
function ItemInput({ label, type, items, onChange, dataCy }: { label: string; type: string; items: string[]; onChange: (items: string[]) => void; dataCy: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    if (!draft.trim()) return;
    onChange([...items, draft.trim()]);
    setDraft("");
  };
  return (
    <div data-slot="plain" className="border-b border-border py-3" data-cy={dataCy}>
      <Label htmlFor={`review-${type}-input`} className="text-base font-medium text-muted-foreground">{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={`review-${type}-input`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Add ${type}...`}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
          className="bg-transparent px-0 text-left! font-semibold"
        />
        <Button type="button" size="icon" variant="ghost" className="-mr-2.75" onClick={add} aria-label={`Add ${type}`}>
          <Plus aria-hidden="true" />
        </Button>
      </div>
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 wrap-break-word">{item}</span>
          <Button type="button" size="icon" variant="ghost" className="-mr-2.75" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${item}`}>
            <X aria-hidden="true" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function ReviewDialogInner({
  open,
  onOpenChange,
  review,
  onSave,
  onDelete,
  currentEmail,
}: ReviewDialogProps) {
  const isEditing = !!review;
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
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
          period: "weekly",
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

  const period = watch("period");
  const metrics = watch("metrics");
  const values = Object.values(metrics).filter((v): v is number => typeof v === "number");
  const score = values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;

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
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage plates="pale-navy">
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>{`How was your ${{ daily: "day", weekly: "week", monthly: "month" }[period]}?`}</DialogTitle>
          <DialogDescription>
            {isEditing ? "Update your review and reflect on progress." : "Record your performance and progress."}
          </DialogDescription>
        </ResponsiveDialogHeader>

        <form id="review-dialog-form" onSubmit={handleSubmit(onSubmit)} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          <p className="pb-2">
            <b className="block text-[4.5rem] leading-none tracking-[-0.06em] tabular-nums">{score}</b>
            <span className="text-muted-foreground">out of 100</span>
          </p>
          {activeMetrics.map((key) => (
            <div key={key} className="py-2.5">
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="font-semibold">{metricLabels[key]}</span>
                <b className="text-xl tabular-nums">{metrics[key] ?? 75}</b>
              </div>
              <Slider
                aria-label={`${metricLabels[key]} score`}
                value={[metrics[key] ?? 75]}
                onValueChange={([value]) =>
                  setValue(`metrics.${key as keyof ReviewMetrics}`, value, { shouldDirty: true, shouldValidate: true })
                }
                className="h-7 **:data-[slot=slider-thumb]:h-6 **:data-[slot=slider-thumb]:w-2.5 **:data-[slot=slider-thumb]:rounded-none **:data-[slot=slider-thumb]:border-0 **:data-[slot=slider-thumb]:bg-foreground"
              />
            </div>
          ))}
          <FormCard title="Review">
            <div>
              <Label>Period</Label>
              <Controller
                    control={control}
                    name="period"
                    render={({ field }) => (
                      <div className="space-y-1.5">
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
            <div>
              <Label>Date</Label>
              <Controller
                    control={control}
                    name="createdAt"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <DateFilter
                          value={toLocalDateKey(field.value)}
                          onChange={(v) => field.onChange(v ? fromLocalDateKey(v) : Date.now())}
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
            <div>
              <Label>For</Label>
              <Controller
                  control={control}
                  name="context"
                  render={({ field }) => (
                    <ContextPicker
                      value={field.value as "work" | "personal" | undefined}
                      lockedTo={!isEditing && activeContext !== "all" ? activeContext : undefined}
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
            <ItemInput label="Highlights" type="highlight" items={watch("highlights") ?? []} onChange={(v) => setValue("highlights", v)} dataCy="review-highlight-section" />
            <ItemInput label="Blockers" type="blocker" items={watch("blockers") ?? []} onChange={(v) => setValue("blockers", v)} dataCy="review-blocker-section" />
            <ItemInput label="To improve" type="improvement" items={watch("improvements") ?? []} onChange={(v) => setValue("improvements", v)} dataCy="review-improvement-section" />
            <div>
              <Label>Note</Label>
              <Controller
                  control={control}
                  name="notes"
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <Textarea
                        {...field}
                        placeholder="Anything else"
                        rows={2}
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
          </FormCard>
        </form>

        <ResponsiveDialogFooter>
          <Button
            size="lg"
            icon={<Check aria-hidden="true" />}
            type="submit"
            form="review-dialog-form"
            disabled={!isValid || isSubmitting}
            data-cy="review-save-button"
          >
            {isSubmitting ? "Saving..." : "Save review"}
          </Button>
          {review && onDelete && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" data-cy="review-delete-trigger">Delete review</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this review?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {`The ${periodLabels[review.period].toLowerCase()} review from ${formatReviewDate(review.createdAt)} is removed for good.`}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction tone="danger" onClick={() => onDelete(review)} data-cy="review-confirm-delete">Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function ReviewDialog(props: ReviewDialogProps) {
  return <ReviewDialogInner key={props.review?.id ?? "new"} {...props} />;
}
