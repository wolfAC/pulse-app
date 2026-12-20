"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { DateFilter } from "@/components/ui/date-filter";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { Textarea } from "@/components/ui/textarea";
import type { DialogTab, GoalDialogProps } from "@/features/goals/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn, generateId } from "@/lib/utils";
import { isDuplicateGoal } from "@/lib/validation/duplicate-checks/finance-goal.validator";
import { goalSchema, type Goal } from "@/lib/validation/schemas/goal.schema";
import { FormCard } from "@/components/ui/form-card";
import { priorityConfig } from "@/features/goals/constants";
import { RadialScore } from "@/features/performance/components/radial-score";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Flag, ListChecks, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ContextPicker } from "@/components/ui/context-picker";
import { usePrefs } from "@/lib/prefs/usePrefs";

// ---------------------------------------------------------------------------
// Steps: one checklist for what used to be separate milestones and tasks.
// Storage is unchanged: on save, steps are split back into `milestones` and
// `tasks` by `kind`.
// ---------------------------------------------------------------------------

type StepKind = "milestone" | "task";

interface FormStep {
  id: string;
  title: string;
  completed: boolean;
  kind: StepKind;
}

type GoalFormValues = Goal & { steps: FormStep[] };

const STEP_TONE: Record<StepKind, { chip: string; input: string }> = {
  milestone: {
    chip: "bg-primary/12 text-primary-emphasis",
    input: "border-primary/30 focus-visible:ring-primary/30",
  },
  task: {
    chip: "bg-success/12 text-success",
    input: "border-success/30 focus-visible:ring-success/30",
  },
};

interface StepsCardProps {
  items: FormStep[];
  value: string;
  onValueChange: (value: string) => void;
  kind: StepKind;
  onKindChange: (kind: StepKind) => void;
  onAdd: () => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

function StepsCard({
  items,
  value,
  onValueChange,
  kind,
  onKindChange,
  onAdd,
  onToggle,
  onDelete,
}: StepsCardProps) {
  const done = items.filter((i) => i.completed).length;
  const isMilestone = kind === "milestone";

  return (
    <section className="flex min-h-56 flex-1 flex-col gap-3 rounded-xl bg-foreground/4 p-4">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary"
        >
          <ListChecks className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold leading-tight">Steps</h3>
          <p className="text-xs text-muted-foreground tabular-nums">
            {items.length === 0
              ? "Break the goal into steps. Flag the big checkpoints as milestones."
              : `${done} of ${items.length} done`}
          </p>
        </div>
      </div>

      {/* Add first, so the field never scrolls away as the list grows. The add
          button sits inside the field and steps are tinted chips, as in the
          Performance review highlights. */}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-pressed={isMilestone}
          aria-label="Mark next step as a milestone"
          title="Mark next step as a milestone"
          data-cy="goal-step-kind-toggle"
          onClick={() => onKindChange(isMilestone ? "task" : "milestone")}
          className={cn(
            "size-11 shrink-0 bg-background",
            isMilestone && "border-primary/40 bg-primary/12 text-primary-emphasis",
          )}
        >
          <Flag className="size-4" aria-hidden="true" />
        </Button>
        <div className="relative min-w-0 flex-1">
          <Input
            data-cy="goal-step-input"
            aria-label={isMilestone ? "Add milestone" : "Add task"}
            placeholder={isMilestone ? "Add a milestone…" : "Add a task…"}
            className={cn("h-11 bg-background pr-14", STEP_TONE[kind].input)}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onAdd())}
            maxLength={100}
            autoComplete="off"
          />
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={onAdd}
            disabled={!value.trim()}
            data-cy="goal-step-add-button"
            aria-label={isMilestone ? "Add milestone" : "Add task"}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg"
          >
            <Plus className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border px-4 py-6 text-center">
          <ListChecks className="size-5 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium">No steps yet</p>
          <p className="text-xs text-muted-foreground">
            Type above and press Enter to add one.
          </p>
        </div>
      ) : (
        <ul className="flex min-h-0 flex-1 flex-wrap content-start gap-1.5 overflow-y-auto overscroll-contain">
          {items.map((item) => (
            <li
              key={item.id}
              className={cn(
                "inline-flex max-w-full items-center rounded-full text-sm font-medium transition-opacity",
                STEP_TONE[item.kind].chip,
                item.completed && "opacity-60",
              )}
            >
              {/* Tap the chip to tick it; the cross removes it. */}
              <button
                type="button"
                role="checkbox"
                aria-checked={item.completed}
                data-kind={item.kind}
                onClick={() => onToggle(item.id)}
                className="inline-flex min-h-9 min-w-0 items-center gap-1.5 rounded-full py-1 pr-1 pl-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {item.completed ? (
                  <Check className="size-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  item.kind === "milestone" && (
                    <Flag className="size-3.5 shrink-0" aria-hidden="true" />
                  )
                )}
                <span className={cn("wrap-break-word", item.completed && "line-through")}>
                  {item.title}
                </span>
                {item.kind === "milestone" && <span className="sr-only">(milestone)</span>}
              </button>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                className="mr-1 flex size-9 shrink-0 items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:size-7"
                aria-label={`Remove ${item.title}`}
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Inner component (remounts on key change)
// ---------------------------------------------------------------------------

function GoalDialogInner({
  open,
  onOpenChange,
  goal,
  onSave,
}: GoalDialogProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const [activeTab, setActiveTab] = useState<DialogTab>("details");
  const [stepInput, setStepInput] = useState("");
  const [nextKind, setNextKind] = useState<StepKind>("task");
  const [manualComplete, setManualComplete] = useState(
    goal?.status === "completed",
  );
  const isNarrow = useIsMobile();
  const isEditing = !!goal;
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const defaultContext = (activeContext === "all" ? "personal" : activeContext) as "work" | "personal";

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { isValid, isSubmitting, errors },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: goal
      ? {
          title: goal.title,
          description: goal.description,
          priority: goal.priority,
          dueDate: goal.dueDate ?? "",
          context: goal.context ?? "personal",
          // Milestones first, as they were listed before the merge.
          steps: [
            ...(goal.milestones ?? []).map((m) => ({ ...m, kind: "milestone" as const })),
            ...(goal.tasks ?? []).map((t) => ({ ...t, kind: "task" as const })),
          ],
        }
      : {
          title: "",
          description: "",
          priority: "medium",
          dueDate: "",
          context: defaultContext,
          steps: [],
        },
    mode: "onChange",
  });

  useEffect(() => {
    trigger();
  }, [trigger]);

  const steps = watch("steps") ?? [];
  const totalSteps = steps.length;
  const doneSteps = steps.filter((st) => st.completed).length;
  const progress =
    totalSteps === 0
      ? (goal?.progress ?? 0)
      : Math.round((doneSteps / totalSteps) * 100);

  const addStep = () => {
    const val = stepInput.trim();
    if (!val) return;

    setValue("steps", [
      ...(watch("steps") ?? []),
      { id: generateId(), title: val, completed: false, kind: nextKind },
    ]);
    setStepInput("");
  };

  const toggleStep = (id: string) => {
    setValue(
      "steps",
      (watch("steps") ?? []).map((st) =>
        st.id === id ? { ...st, completed: !st.completed } : st,
      ),
    );
  };

  const deleteStep = (id: string) => {
    setValue(
      "steps",
      (watch("steps") ?? []).filter((st) => st.id !== id),
    );
  };

  const onSubmit = async (data: GoalFormValues) => {
    if (!currentEmail) return;

    if (stepInput.trim()) addStep();

    if (!isEditing) {
      const isDup = await isDuplicateGoal(data.title, currentEmail);
      if (isDup) {
        toast({
          variant: "destructive",
          title: "Duplicate Record",
          description: "A goal with this title already exists.",
        });
        return;
      }
    }

    // Split the merged list back into the stored milestones and tasks.
    const allSteps = watch("steps") ?? [];
    const toStored = ({ kind: _kind, ...rest }: FormStep) => rest;
    const milestones = allSteps.filter((st) => st.kind === "milestone").map(toStored);
    const tasks = allSteps.filter((st) => st.kind === "task").map(toStored);
    const computedProgress =
      allSteps.length === 0
        ? (goal?.progress ?? 0)
        : Math.round((allSteps.filter((st) => st.completed).length / allSteps.length) * 100);
    const status =
      manualComplete || computedProgress === 100 ? "completed" : "active";

    // `steps` is form-only; it never reaches storage.
    const goalFields: Partial<GoalFormValues> = { ...data };
    delete goalFields.steps;
    await onSave({
      ...(goal && { id: goal.id }),
      ...goalFields,
      milestones,
      tasks,
      progress: computedProgress,
      status,
    });
    onOpenChange?.(false);
  };

  const tabs = [
    { value: "details" as const, label: "Details" },
    {
      value: "progress" as const,
      label: (
        <span className="flex items-center gap-1.5">
          Progress
          {isEditing && (
            <Badge variant="secondary" className="text-xs tabular-nums">
              {progress}%
            </Badge>
          )}
        </span>
      ),
    },
  ] satisfies { value: DialogTab; label: React.ReactNode }[];

  // Wide screens put the tabs at the end of the page title; phones keep them above the form.
  const tabsNav = (
    <NavTabs
      value={activeTab}
      onValueChange={setActiveTab}
      tabs={tabs}
      fullWidthOnMobile
    />
  );

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent
        className="max-w-lg flex flex-col h-[90vh] p-0 gap-0"
        showCloseButton={true}
      >
        <ResponsiveDialogHeader
          className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate"
          actions={!isNarrow ? tabsNav : undefined}
        >
          <DialogTitle>{isEditing ? "Edit Goal" : "Add Goal"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update goal details and steps."
              : "Set an outcome-based goal and track progress."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        {/* On phones the tab switch is pinned above the form: only the cards below it scroll. */}
        {isNarrow && <div className="shrink-0 px-4 pb-4">{tabsNav}</div>}
        <form
          id="goal-dialog-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto flex flex-col px-4 pb-4 pt-0 space-y-5 md:px-6 md:pt-0 lg:pb-6"
        >

          {/* ── Details tab ── */}
          {activeTab === "details" && (
            <div className="mt-4 space-y-4 max-md:mt-0 lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-4 lg:space-y-0">
              {/* What: the goal itself. Title leads, as the one required field. */}
              <FormCard title="Goal" className="lg:flex lg:flex-col lg:space-y-0 lg:gap-4">
                <div className="space-y-2">
                  <Label>Context</Label>
                  <Controller
                    control={control}
                    name="context"
                    render={({ field }) => (
                      <ContextPicker
                        value={field.value as "work" | "personal" | undefined}
                        onChange={field.onChange}
                        lockedTo={!isEditing && activeContext !== "all" ? activeContext : undefined}
                      />
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="title">
                    Title
                    <span className="text-destructive" aria-hidden="true">*</span>
                    <span className="sr-only">(required)</span>
                  </Label>
                  <Controller
                    control={control}
                    name="title"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <Input
                          {...field}
                          id="title"
                          data-cy="goal-title-input"
                          placeholder="Learn a new language"
                          maxLength={100}
                          autoComplete="off"
                          className="h-14.5 bg-background text-base font-medium"
                          aria-invalid={!!errors.title && !!field.value}
                          aria-describedby={errors.title && field.value ? "title-error" : undefined}
                        />
                        {errors.title && field.value && (
                          <p id="title-error" role="alert" className="text-xs text-destructive">
                            {errors.title.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>

                <div className="space-y-2 lg:flex lg:flex-1 lg:flex-col">
                  <div className="flex items-baseline justify-between">
                    <Label htmlFor="description">
                      Description
                      <span className="text-xs font-normal text-muted-foreground">Optional</span>
                    </Label>
                    <span className="text-xs tabular-nums text-muted-foreground" aria-hidden="true">
                      {(watch("description") ?? "").length}/1000
                    </span>
                  </div>
                  <Controller
                    control={control}
                    name="description"
                    render={({ field }) => (
                      <div className="space-y-1.5 lg:flex lg:flex-1 lg:flex-col">
                        <Textarea
                          {...field}
                          id="description"
                          data-cy="goal-description-input"
                          placeholder="Why does it matter? What does done look like?"
                          rows={3}
                          maxLength={1000}
                          className="bg-background lg:field-sizing-fixed lg:flex-1 lg:resize-none"
                          aria-invalid={!!errors.description && !!field.value}
                          aria-describedby={errors.description && field.value ? "description-error" : undefined}
                        />
                        {errors.description && field.value && (
                          <p id="description-error" role="alert" className="text-xs text-destructive">
                            {errors.description.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>
              </FormCard>

              {/* How: importance, deadline and where it belongs. */}
              <FormCard title="Plan">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <div className="space-y-2">
                  <Label id="priority-label" className="h-4">Priority</Label>
                  <Controller
                    control={control}
                    name="priority"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <div
                          role="group"
                          aria-labelledby="priority-label"
                          data-cy="goal-priority-select"
                          // Same height as the other inputs (Due date, selects): h-14.5.
                          className="grid h-14.5 grid-cols-3 gap-1 rounded-xl bg-background p-1"
                        >
                          {(["low", "medium", "high"] as const).map((level) => {
                            const selected = field.value === level;
                            return (
                              <button
                                key={level}
                                type="button"
                                aria-pressed={selected}
                                data-cy={`goal-priority-${level}`}
                                onClick={() => field.onChange(level)}
                                className={cn(
                                  "flex h-full items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none",
                                  selected
                                    ? "bg-foreground/10 text-foreground shadow-xs"
                                    : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                                )}
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "size-2 rounded-full bg-current",
                                    priorityConfig[level].className,
                                  )}
                                />
                                {priorityConfig[level].label}
                              </button>
                            );
                          })}
                        </div>
                        {errors.priority && field.value && (
                          <p id="priority-error" role="alert" className="text-xs text-destructive">
                            {errors.priority.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dueDate" className="h-4">
                    Due date
                    <span className="text-xs font-normal text-muted-foreground">Optional</span>
                  </Label>
                  <Controller
                    control={control}
                    name="dueDate"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <DateFilter
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          variant="full"
                          dataCy="goal-due-date-input"
                        />
                        {errors.dueDate && field.value && (
                          <p id="dueDate-error" role="alert" className="text-xs text-destructive">
                            {errors.dueDate.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>

                </div>

              </FormCard>
            </div>
          )}

          {/* ── Progress tab ── */}
          {activeTab === "progress" && (
            <div className="mt-4 flex min-h-0 flex-1 flex-col space-y-4 max-md:mt-0">
              {/* Overview: where the goal stands, and a manual finish. */}
              <FormCard>
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <RadialScore
                      score={progress}
                      size={isNarrow ? "md" : "lg"}
                      color="text-primary stroke-primary"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <p className="truncate text-base font-semibold tracking-tight">
                          {watch("title") || "Untitled goal"}
                        </p>
                        <p className="text-sm text-muted-foreground tabular-nums">
                          {doneSteps} of {totalSteps} steps done
                        </p>
                      </div>
                      <Progress
                        value={progress}
                        className="h-2"
                        aria-label="Goal progress"
                      />
                    </div>
                  </div>
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border/70 bg-background px-4 text-sm transition-colors has-data-[state=checked]:border-primary/40 has-data-[state=checked]:bg-primary/8 md:w-72 md:shrink-0">
                    <span className="flex-1">
                      <span className="block font-medium">Mark goal as complete</span>
                      <span className="block text-xs text-muted-foreground">
                        Finish it now, even with steps left.
                      </span>
                    </span>
                    <Checkbox
                      checked={manualComplete}
                      onCheckedChange={(v) => setManualComplete(!!v)}
                      className="size-6 rounded-full"
                      data-cy="goal-mark-complete-checkbox"
                    />
                  </label>
                </div>
              </FormCard>

              <StepsCard
                items={steps}
                value={stepInput}
                onValueChange={setStepInput}
                kind={nextKind}
                onKindChange={setNextKind}
                onAdd={addStep}
                onToggle={toggleStep}
                onDelete={deleteStep}
              />
            </div>
          )}
        </form>

        <ResponsiveDialogFooter className="px-4 py-4 shrink-0 border-t flex flex-col md:px-6 gap-2 sm:flex-col sm:gap-2 md:flex-row md:items-center md:justify-between">
          {!isValid && (
            <p className="hidden text-xs text-muted-foreground md:block" data-cy="goal-save-hint">
              Add a goal title to save.
            </p>
          )}
          <Button
            type="submit"
            form="goal-dialog-form"
            className="w-full md:ml-auto md:w-auto md:min-w-44"
            disabled={!isValid || isSubmitting}
            data-cy="goal-save-button"
          >
            {isEditing ? "Save changes" : "Add goal"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function GoalDialog(props: GoalDialogProps) {
  return <GoalDialogInner key={props.goal?.id ?? "new"} {...props} />;
}
