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
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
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
import { Textarea } from "@/components/ui/textarea";
import type { DialogTab, GoalDialogProps } from "@/features/goals/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { generateId } from "@/lib/utils";
import { isDuplicateGoal } from "@/lib/validation/duplicate-checks/finance-goal.validator";
import { goalSchema, type Goal } from "@/lib/validation/schemas/goal.schema";
import { RadialScore } from "@/features/performance/components/radial-score";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2, Flag, ListTodo } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ContextPicker } from "@/components/ui/context-picker";
import { usePrefs } from "@/lib/prefs/usePrefs";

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
  const [milestoneInput, setMilestoneInput] = useState("");
  const [taskInput, setTaskInput] = useState("");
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
  } = useForm<
    Goal & {
      milestones: { id: string; title: string; completed: boolean }[];
      tasks: { id: string; title: string; completed: boolean }[];
    }
  >({
    resolver: zodResolver(goalSchema),
    defaultValues: goal
      ? {
          title: goal.title,
          description: goal.description,
          priority: goal.priority,
          dueDate: goal.dueDate ?? "",
          context: goal.context ?? "personal",
          milestones: goal.milestones ?? [],
          tasks: goal.tasks ?? [],
        }
      : {
          title: "",
          description: "",
          priority: "medium",
          dueDate: "",
          context: defaultContext,
          milestones: [],
          tasks: [],
        },
    mode: "onChange",
  });

  useEffect(() => {
    trigger();
  }, [trigger]);

  const progress = (() => {
    const milestones = watch("milestones") ?? [];
    const tasks = watch("tasks") ?? [];
    const total = milestones.length + tasks.length;
    if (total === 0) return goal?.progress ?? 0;
    const done =
      milestones.filter((m) => m.completed).length +
      tasks.filter((t) => t.completed).length;
    return Math.round((done / total) * 100);
  })();

  const addMilestone = () => {
    const val = milestoneInput.trim();
    if (!val) return;

    const current = watch("milestones") ?? [];
    setValue("milestones", [
      ...current,
      { id: generateId(), title: val, completed: false },
    ]);
    setMilestoneInput("");
  };

  const addTask = () => {
    const val = taskInput.trim();
    if (!val) return;

    const current = watch("tasks") ?? [];
    setValue("tasks", [
      ...current,
      { id: generateId(), title: val, completed: false },
    ]);
    setTaskInput("");
  };

  const toggleMilestone = (id: string) => {
    const current = watch("milestones") ?? [];
    setValue(
      "milestones",
      current.map((m) => (m.id === id ? { ...m, completed: !m.completed } : m)),
    );
  };

  const toggleTask = (id: string) => {
    const current = watch("tasks") ?? [];
    setValue(
      "tasks",
      current.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
    );
  };

  const deleteMilestone = (id: string) => {
    const current = watch("milestones") ?? [];
    setValue(
      "milestones",
      current.filter((m) => m.id !== id),
    );
  };

  const deleteTask = (id: string) => {
    const current = watch("tasks") ?? [];
    setValue(
      "tasks",
      current.filter((t) => t.id !== id),
    );
  };

  const onSubmit = async (data: Goal) => {
    if (!currentEmail) return;

    if (milestoneInput.trim()) addMilestone();
    if (taskInput.trim()) addTask();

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

    const milestones = watch("milestones") ?? [];
    const tasks = watch("tasks") ?? [];
    const total = milestones.length + tasks.length;
    const done =
      milestones.filter((m) => m.completed).length +
      tasks.filter((t) => t.completed).length;
    const computedProgress =
      total === 0 ? (goal?.progress ?? 0) : Math.round((done / total) * 100);
    const status =
      manualComplete || computedProgress === 100 ? "completed" : "active";

    await onSave({
      ...(goal && { id: goal.id }),
      ...data,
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

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        className="max-w-lg flex flex-col h-[90vh] p-0 gap-0"
        showCloseButton={true}
      >
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>{isEditing ? "Edit Goal" : "Create Goal"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update goal details, milestones and tasks."
              : "Set a new outcome-based goal to track your progress."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        <form
          id="goal-dialog-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto px-6 py-4 space-y-5"
        >
          <NavTabs
            value={activeTab}
            onValueChange={setActiveTab}
            tabs={tabs}
            fullWidthOnMobile
          />

          {/* ── Details tab ── */}
          {activeTab === "details" && (
            <div className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label>Context</Label>
                <Controller
                  control={control}
                  name="context"
                  render={({ field }) => (
                    <ContextPicker
                      value={field.value as "work" | "personal" | undefined}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Controller
                  control={control}
                  name="title"
                  render={({ field }) => (
                    <div className="space-y-1">
                      <Input
                        {...field}
                        id="title"
                        data-cy="goal-title-input"
                        placeholder="e.g. Learn a new language"
                        maxLength={100}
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

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Controller
                  control={control}
                  name="description"
                  render={({ field }) => (
                    <div className="space-y-1">
                      <Textarea
                        {...field}
                        id="description"
                        data-cy="goal-description-input"
                        placeholder="Describe your goal..."
                        rows={10}
                        maxLength={1000}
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

              <div className="grid gap-4 grid-cols-2">
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Controller
                    control={control}
                    name="priority"
                    render={({ field }) => (
                      <div className="space-y-1">
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            data-cy="goal-priority-select"
                            aria-invalid={!!errors.priority && !!field.value}
                            aria-describedby={errors.priority && field.value ? "priority-error" : undefined}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                          </SelectContent>
                        </Select>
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
                  <Label htmlFor="dueDate">Due Date</Label>
                  <Controller
                    control={control}
                    name="dueDate"
                    render={({ field }) => (
                      <div className="space-y-1">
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
            </div>
          )}

          {/* ── Progress tab (goals only) ── */}
          {activeTab === "progress" && (
            <div className="mt-4 flex min-h-0 flex-col">
              <div className="rounded-xl bg-foreground/[0.04] overflow-hidden">
                {/* Overview: radial progress + goal name + mark complete */}
                <div className="flex items-center gap-4 p-4">
                  <RadialScore
                    score={progress}
                    size="md"
                    color="text-primary stroke-primary"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className="truncate text-[0.9375rem] font-semibold tracking-tight">
                        {watch("title") || "Untitled goal"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {(watch("milestones") ?? []).filter((m) => m.completed).length} of{" "}
                        {(watch("milestones") ?? []).length} milestones ·{" "}
                        {(watch("tasks") ?? []).filter((t) => t.completed).length} of{" "}
                        {(watch("tasks") ?? []).length} tasks done
                      </p>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={manualComplete}
                        onCheckedChange={(v) => setManualComplete(!!v)}
                        data-cy="goal-mark-complete-checkbox"
                      />
                      Mark goal as complete
                    </label>
                  </div>
                </div>

                {/* Milestones */}
                <div className="space-y-3 border-t border-border/60 p-4">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-1.5">
                      <Flag className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      Milestones
                    </Label>
                    <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5 tabular-nums text-[11px] font-semibold text-muted-foreground">
                      {(watch("milestones") ?? []).filter((m) => m.completed).length}/
                      {(watch("milestones") ?? []).length}
                    </span>
                  </div>
                  <div className="max-h-32 h-32 overflow-y-auto overscroll-contain space-y-2 pr-1">
                    {(watch("milestones") ?? []).length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center">
                        <Flag className="size-6 text-muted-foreground" aria-hidden="true" />
                        <p className="text-xs text-center text-muted-foreground">
                          No milestones added yet.
                        </p>
                      </div>
                    ) : (
                      (watch("milestones") ?? []).map((m) => (
                        <div key={m.id} className="group flex items-center gap-2">
                          <label className="flex flex-1 items-center gap-2">
                            <Checkbox
                              checked={m.completed}
                              onCheckedChange={() => toggleMilestone(m.id)}
                            />
                            <span
                              className={`flex-1 text-sm ${
                                m.completed
                                  ? "line-through text-muted-foreground"
                                  : ""
                              }`}
                            >
                              {m.title}
                            </span>
                          </label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-destructive transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
                            onClick={() => deleteMilestone(m.id)}
                            aria-label={`Remove ${m.title}`}
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      data-cy="goal-milestone-input"
                      placeholder="Add milestone…"
                      className="h-8 text-sm"
                      value={milestoneInput}
                      onChange={(e) => setMilestoneInput(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" && (e.preventDefault(), addMilestone())
                      }
                      maxLength={100}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={addMilestone}
                      data-cy="goal-milestone-add-button"
                      className="shrink-0"
                      aria-label="Add milestone"
                    >
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Tasks */}
                <div className="space-y-3 border-t border-border/60 p-4">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-1.5">
                      <ListTodo className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      Tasks
                    </Label>
                    <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5 tabular-nums text-[11px] font-semibold text-muted-foreground">
                      {(watch("tasks") ?? []).filter((t) => t.completed).length}/
                      {(watch("tasks") ?? []).length}
                    </span>
                  </div>
                  <div className="max-h-32 h-32 overflow-y-auto overscroll-contain space-y-2 pr-1">
                    {(watch("tasks") ?? []).length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center">
                        <ListTodo className="size-6 text-muted-foreground" aria-hidden="true" />
                        <p className="text-xs text-center text-muted-foreground">
                          No tasks added yet.
                        </p>
                      </div>
                    ) : (
                      (watch("tasks") ?? []).map((t) => (
                        <div key={t.id} className="group flex items-center gap-2">
                          <label className="flex flex-1 items-center gap-2">
                            <Checkbox
                              checked={t.completed}
                              onCheckedChange={() => toggleTask(t.id)}
                            />
                            <span
                              className={`flex-1 text-sm ${
                                t.completed
                                  ? "line-through text-muted-foreground"
                                  : ""
                              }`}
                            >
                              {t.title}
                            </span>
                          </label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-destructive transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
                            onClick={() => deleteTask(t.id)}
                            aria-label={`Remove ${t.title}`}
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      data-cy="goal-task-input"
                      placeholder="Add task…"
                      className="h-8 text-sm"
                      value={taskInput}
                      onChange={(e) => setTaskInput(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" && (e.preventDefault(), addTask())
                      }
                      maxLength={100}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={addTask}
                      data-cy="goal-task-add-button"
                      className="shrink-0"
                      aria-label="Add task"
                    >
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </form>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange?.(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="goal-dialog-form"
            className="flex-1"
            disabled={!isValid || isSubmitting}
            data-cy="goal-save-button"
          >
            Save
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function GoalDialog(props: GoalDialogProps) {
  return <GoalDialogInner key={props.goal?.id ?? "new"} {...props} />;
}
