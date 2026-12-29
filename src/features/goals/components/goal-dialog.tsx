"use client";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ContextPicker } from "@/components/ui/context-picker";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BigInput, FormCard } from "@/components/ui/form-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Block, Row, Tick } from "@/components/ui/plate-parts";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { GoalDialogProps } from "@/features/goals/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { generateId } from "@/lib/utils";
import { isDuplicateGoal } from "@/lib/validation/duplicate-checks/finance-goal.validator";
import { goalSchema, type Goal } from "@/lib/validation/schemas/goal.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Flag, Footprints, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";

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

interface StepsProps {
  items: FormStep[];
  value: string;
  onValueChange: (value: string) => void;
  kind: StepKind;
  onKindChange: (kind: StepKind) => void;
  onAdd: () => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

function Steps({ items, value, onValueChange, kind, onKindChange, onAdd, onToggle, onDelete }: StepsProps) {
  const done = items.filter((i) => i.completed).length;
  const isMilestone = kind === "milestone";
  const next = items.find((i) => !i.completed);
  const addLabel = isMilestone ? "Add milestone" : "Add step";

  return (
    <Block
      title="Steps"
      action={items.length > 0 && <span className="text-[0.9375rem] text-muted-foreground tabular-nums">{done} of {items.length} steps done</span>}
    >
      {items.map((item) => (
        <Row
          key={item.id}
          icon={item.kind === "milestone" ? Flag : Footprints}
          title={item.title}
          done={item.completed}
          sub={item.id === next?.id ? (item.kind === "milestone" ? "Next milestone" : "Next") : item.kind === "milestone" ? "Milestone" : undefined}
          end={
            <>
              <Button type="button" variant="ghost" size="icon" onClick={() => onDelete(item.id)} aria-label={`Remove ${item.title}`} className="text-muted-foreground">
                <X aria-hidden="true" />
              </Button>
              <Tick checked={item.completed} onClick={() => onToggle(item.id)} aria-label={item.title} data-kind={item.kind} />
            </>
          }
        />
      ))}
      <div data-slot="plain" className="flex items-center gap-2 border-b border-border py-2">
        <Button
          type="button"
          variant={isMilestone ? "default" : "ghost"}
          size="icon"
          aria-pressed={isMilestone}
          aria-label="Mark next step as a milestone"
          title="Mark next step as a milestone"
          data-cy="goal-step-kind-toggle"
          onClick={() => onKindChange(isMilestone ? "task" : "milestone")}
        >
          <Flag aria-hidden="true" />
        </Button>
        <Input
          data-cy="goal-step-input"
          aria-label={addLabel}
          placeholder={isMilestone ? "Add a milestone" : "Add a step"}
          className="min-w-0 flex-1"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onAdd())}
          maxLength={100}
          autoComplete="off"
        />
        <Button type="button" variant="ghost" size="icon" onClick={onAdd} disabled={!value.trim()} data-cy="goal-step-add-button" aria-label={addLabel}>
          <Plus aria-hidden="true" />
        </Button>
      </div>
    </Block>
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
  onDelete,
}: GoalDialogProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const [stepInput, setStepInput] = useState("");
  const [nextKind, setNextKind] = useState<StepKind>("task");
  const [manualComplete, setManualComplete] = useState(
    goal?.status === "completed",
  );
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

  const fieldError = (name: "title" | "description" | "priority" | "dueDate") => {
    const message = watch(name) ? errors[name]?.message : undefined;
    return message && <p id={`${name}-error`} role="alert" className="py-2 text-[0.9375rem] text-destructive">{message}</p>;
  };
  const invalid = (name: "title" | "description" | "priority" | "dueDate") => !!errors[name] && !!watch(name);

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>What do you want to reach?</DialogTitle>
          <DialogDescription>{isEditing ? "Update goal details and steps." : "Set an outcome-based goal and track progress."}</DialogDescription>
        </ResponsiveDialogHeader>
        <form id="goal-dialog-form" onSubmit={handleSubmit(onSubmit)} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          <Controller
            control={control}
            name="title"
            render={({ field }) => (
              <BigInput
                {...field}
                id="title"
                aria-label="Goal title"
                data-cy="goal-title-input"
                placeholder="Run a 10K"
                maxLength={100}
                autoComplete="off"
                aria-invalid={invalid("title")}
                aria-describedby={invalid("title") ? "title-error" : undefined}
              />
            )}
          />
          {fieldError("title")}
          <FormCard title="About">
            <div>
              <Label htmlFor="dueDate">By</Label>
              <Controller
                control={control}
                name="dueDate"
                render={({ field }) => <DateFilter value={field.value ?? ""} onChange={field.onChange} variant="full" dataCy="goal-due-date-input" />}
              />
            </div>
            {fieldError("dueDate")}
            <div>
              <Label htmlFor="description">Why</Label>
              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <Textarea
                    {...field}
                    id="description"
                    data-cy="goal-description-input"
                    placeholder="What does done look like?"
                    rows={2}
                    maxLength={1000}
                    className="resize-none"
                    aria-invalid={invalid("description")}
                    aria-describedby={invalid("description") ? "description-error" : undefined}
                  />
                )}
              />
            </div>
            {fieldError("description")}
            <div>
              <Label htmlFor="priority">Priority</Label>
              <Controller
                control={control}
                name="priority"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="priority" data-cy="goal-priority-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low" data-cy="goal-priority-low">Low</SelectItem>
                      <SelectItem value="medium" data-cy="goal-priority-medium">Medium</SelectItem>
                      <SelectItem value="high" data-cy="goal-priority-high">High</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            {fieldError("priority")}
            <div>
              <Label>For</Label>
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
          </FormCard>
          <Steps
            items={steps}
            value={stepInput}
            onValueChange={setStepInput}
            kind={nextKind}
            onKindChange={setNextKind}
            onAdd={addStep}
            onToggle={toggleStep}
            onDelete={deleteStep}
          />
          <FormCard title="Finish">
            <div>
              <Label htmlFor="manualComplete">Mark as reached</Label>
              <div className="flex justify-end">
                <Checkbox id="manualComplete" checked={manualComplete} onCheckedChange={(v) => setManualComplete(!!v)} data-cy="goal-mark-complete-checkbox" />
              </div>
            </div>
          </FormCard>
        </form>
        <ResponsiveDialogFooter>
          {!isValid && (
            <p className="text-[0.9375rem] text-muted-foreground" data-cy="goal-save-hint">
              Add a goal title to save.
            </p>
          )}
          <Button
            size="lg"
            icon={<Check aria-hidden="true" />}
            type="submit"
            form="goal-dialog-form"
            disabled={!isValid || isSubmitting}
            data-cy="goal-save-button"
          >
            Save goal
          </Button>
          {goal && onDelete && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" data-cy="goal-delete-trigger">Delete goal</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{`Delete ${goal.title}?`}</AlertDialogTitle>
                  <AlertDialogDescription>Its steps go with it. This cannot be undone.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction tone="danger" onClick={() => onDelete(goal)} data-cy="goal-confirm-delete">Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function GoalDialog(props: GoalDialogProps) {
  return <GoalDialogInner key={props.goal?.id ?? "new"} {...props} />;
}
