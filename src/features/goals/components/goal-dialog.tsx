"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import { Progress } from "@/components/ui/progress";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
} from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { DialogTab, GoalDialogProps } from "@/features/goals/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { generateId } from "@/lib/utils";
import { isDuplicateGoal } from "@/lib/validation/duplicate-checks/finance-goal.validator";
import { goalSchema, type Goal } from "@/lib/validation/schemas/goal.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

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
  const userEmail = useCurrentEmail();
  const [activeTab, setActiveTab] = useState<DialogTab>("details");
  const [milestoneInput, setMilestoneInput] = useState("");
  const [taskInput, setTaskInput] = useState("");
  const isEditing = !!goal;

  const {
    control,
    handleSubmit,
    watch,
    setValue,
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
          type: goal.type ?? "goal",
          title: goal.title,
          description: goal.description,
          priority: goal.priority,
          dueDate: goal.dueDate ?? "",
          milestones: goal.milestones ?? [],
          tasks: goal.tasks ?? [],
        }
      : {
          type: "goal",
          title: "",
          description: "",
          priority: "medium",
          dueDate: "",
          milestones: [],
          tasks: [],
        },
    mode: "onChange",
  });

  const currentType = watch("type");

  const handleTypeChange = (type: "goal" | "habit") => {
    setValue("type", type);
  };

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

  const onSubmit = async (
    data: Goal & {
      milestones: { id: string; title: string; completed: boolean }[];
      tasks: { id: string; title: string; completed: boolean }[];
    },
  ) => {
    console.log("[GoalDialog] 🚀 onSubmit trigger");
    console.log("[GoalDialog] Form Data:", data);
    console.log("[GoalDialog] Current User Email:", userEmail);
    console.log("[GoalDialog] isEditing:", isEditing);

    if (!userEmail) {
      console.error("[GoalDialog] ❌ No userEmail found!");
      toast({
        variant: "destructive",
        title: "Authentication Error",
        description: "User email is missing. Unable to save goal.",
      });
      return;
    }

    if (!isEditing) {
      console.log("[GoalDialog] 🔍 Starting duplicate check...");
      try {
        const isDup = await isDuplicateGoal(data.title, userEmail);
        console.log(`[GoalDialog] Duplicate Check Result: ${isDup} (Title: ${data.title})`);
        if (isDup) {
          console.warn("[GoalDialog] ⚠️ Duplicate found! Triggering toast...");
          toast({
            variant: "destructive",
            title: "Duplicate Record",
            description: "A goal with this title already exists.",
          });
          console.log("[GoalDialog] Toast triggered, aborting submit.");
          return;
        }
        console.log("[GoalDialog] ✅ No duplicate found, proceeding to save.");
      } catch (error) {
        console.error("[GoalDialog] 💥 Duplicate check crashed:", error);
        toast({
          variant: "destructive",
          title: "System Error",
          description: "An error occurred while checking for duplicates.",
        });
        return;
      }
    } else {
      console.log("[GoalDialog] 📝 Edit mode: Skipping duplicate check.");
    }

    try {
      console.log("[GoalDialog] 💾 Attempting to save goal...");
      const status =
        data.type === "goal"
          ? progress === 100
            ? "completed"
            : "active"
          : isEditing
            ? goal?.status
            : "active";

      await onSave({
        ...(goal && { id: goal.id }),
        ...data,
        progress,
        status,
        ...(data.type === "habit" && {
          completedDates: goal?.completedDates ?? [],
        }),
      });
      console.log("[GoalDialog] ✅ Goal saved successfully. Closing dialog.");
      onOpenChange(false);
    } catch (error) {
      console.error("[GoalDialog] ❌ Save failed:", error);
      toast({
        variant: "destructive",
        title: "Save Error",
        description: "Failed to save the goal. Please try again.",
      });
    }
  };

  const tabs = [
    { value: "details" as const, label: "Details" },
    {
      value: "progress" as const,
      label: (
        <span className="flex items-center gap-1.5">
          Progress
          {isEditing && currentType === "goal" && (
            <Badge variant="secondary" className="text-xs">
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
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>{isEditing ? "Edit Goal" : "Create Goal"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update goal details, milestones and tasks."
              : "Set a new goal or daily habit to track your progress."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          <NavTabs
            value={activeTab}
            onValueChange={setActiveTab}
            tabs={tabs}
            fullWidthOnMobile
          />

          {/* ── Details tab ── */}
          {activeTab === "details" && (
            <div className="mt-4 space-y-4">
              {/* Habit toggle */}
              <div className="flex items-center gap-2 rounded-md border p-3 bg-muted/40">
                <Checkbox
                  id="habitToggle"
                  data-cy="goal-type-toggle"
                  checked={currentType === "habit"}
                  onCheckedChange={(v) =>
                    handleTypeChange(v ? "habit" : "goal")
                  }
                />
                <div className="flex flex-col">
                  <Label htmlFor="habitToggle" className="cursor-pointer">
                    Daily Habit
                  </Label>
                  <span className="text-xs text-muted-foreground">
                    Track streaks and monthly completion instead of a due date
                  </span>
                </div>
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
                        placeholder={
                          currentType === "habit"
                            ? "Practice keyboard daily"
                            : "Learn a new language"
                        }
                        maxLength={100}
                      />
                      {errors.title && (
                        <p className="text-xs text-destructive">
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
                        maxLength={500}
                      />
                      {errors.description && (
                        <p className="text-xs text-destructive">
                          {errors.description.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>

              <div
                className={`grid gap-4 ${currentType === "goal" ? "grid-cols-2" : "grid-cols-1"}`}
              >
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
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                          </SelectContent>
                        </Select>
                        {errors.priority && (
                          <p className="text-xs text-destructive">
                            {errors.priority.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>

                {currentType === "goal" && (
                  <div className="space-y-2">
                    <Label htmlFor="dueDate">Due Date</Label>
                    <Controller
                      control={control}
                      name="dueDate"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input
                            {...field}
                            id="dueDate"
                            data-cy="goal-due-date-input"
                            type="date"
                          />
                          {errors.dueDate && (
                            <p className="text-xs text-destructive">
                              {errors.dueDate.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Progress tab (goals only) ── */}
          {activeTab === "progress" && (
            <div className="mt-4 flex h-full min-h-0 flex-col space-y-5">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">Overall Progress</span>
                  <span className="text-muted-foreground">{progress}%</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>

              <Separator />

              {/* Milestones */}
              <div className="space-y-3">
                <Label>Milestones</Label>
                <div className="max-h-32 overflow-y-auto overscroll-contain space-y-2 pr-1">
                  {(watch("milestones") ?? []).map((m) => (
                    <div key={m.id} className="flex items-center gap-2">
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
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-6 text-muted-foreground hover:text-destructive"
                        onClick={() => deleteMilestone(m.id)}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  ))}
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
                    size="sm"
                    variant="outline"
                    onClick={addMilestone}
                    data-cy="goal-milestone-add-button"
                    className="shrink-0"
                  >
                    <Plus className="size-3.5" />
                  </Button>
                </div>
              </div>
              <div className="p-0.5" />

              {/* Tasks */}
              <div className="space-y-3">
                <Label>Tasks</Label>
                <div className="max-h-32 overflow-y-auto overscroll-contain space-y-2 pr-1">
                  {(watch("tasks") ?? []).map((t) => (
                    <div key={t.id} className="flex items-center gap-2">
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
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-6 text-muted-foreground hover:text-destructive"
                        onClick={() => deleteTask(t.id)}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  ))}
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
                    size="sm"
                    variant="outline"
                    onClick={addTask}
                    data-cy="goal-task-add-button"
                    className="shrink-0"
                  >
                    <Plus className="size-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={
              !isValid ||
              isSubmitting ||
              !!milestoneInput.trim() ||
              !!taskInput.trim()
            }
            data-cy="goal-save-button"
          >
            {isEditing ? "Save Changes" : "Create Goal"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function GoalDialog(props: GoalDialogProps) {
  return <GoalDialogInner key={props.goal?.id ?? "new"} {...props} />;
}
