"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Progress } from "@/components/ui/progress";
import { ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { Goal, Priority } from "@/features/goals/types";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

type DialogTab = "details" | "progress";

interface GoalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: Goal | null;
  onSave: (goal: Partial<Goal>) => void;
}

export function GoalDialog({
  open,
  onOpenChange,
  goal,
  onSave,
}: GoalDialogProps) {
  const isEditing = !!goal;

  const [activeTab, setActiveTab] = useState<DialogTab>("details");
  const [type, setType] = useState<"goal" | "habit">("goal");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [milestones, setMilestones] = useState<Goal["milestones"]>([]);
  const [tasks, setTasks] = useState<Goal["tasks"]>([]);
  const [newMilestone, setNewMilestone] = useState("");
  const [newTask, setNewTask] = useState("");

  useEffect(() => {
    if (goal) {
      setType(goal.type ?? "goal");
      setTitle(goal.title);
      setDescription(goal.description);
      setPriority(goal.priority);
      setDueDate(goal.dueDate ?? "");
      setMilestones(goal.milestones ?? []);
      setTasks(goal.tasks ?? []);
    } else {
      setType("goal");
      setTitle("");
      setDescription("");
      setPriority("medium");
      setDueDate("");
      setMilestones([]);
      setTasks([]);
    }
    setActiveTab("details");
    setNewMilestone("");
    setNewTask("");
  }, [goal, open]);

  const progress = (() => {
    const total = (milestones?.length ?? 0) + (tasks?.length ?? 0);
    if (total === 0) return goal?.progress ?? 0;
    const done =
      (milestones?.filter((m) => m.completed).length ?? 0) +
      (tasks?.filter((t) => t.completed).length ?? 0);
    return Math.round((done / total) * 100);
  })();

  const addMilestone = () => {
    if (!newMilestone.trim()) return;
    setMilestones((prev) => [
      ...(prev ?? []),
      {
        id: crypto.randomUUID(),
        title: newMilestone.trim(),
        completed: false,
      },
    ]);
    setNewMilestone("");
  };

  const addTask = () => {
    if (!newTask.trim()) return;
    setTasks((prev) => [
      ...(prev ?? []),
      { id: crypto.randomUUID(), title: newTask.trim(), completed: false },
    ]);
    setNewTask("");
  };

  const toggleMilestone = (id: string) =>
    setMilestones((prev) =>
      (prev ?? []).map((m) =>
        m.id === id ? { ...m, completed: !m.completed } : m,
      ),
    );

  const toggleTask = (id: string) =>
    setTasks((prev) =>
      (prev ?? []).map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t,
      ),
    );

  const deleteMilestone = (id: string) =>
    setMilestones((prev) => (prev ?? []).filter((m) => m.id !== id));

  const deleteTask = (id: string) =>
    setTasks((prev) => (prev ?? []).filter((t) => t.id !== id));

  const isValid = type === "habit" ? !!title : !!title && !!dueDate;

  const handleSubmit = () => {
    if (!isValid) return;

    const status = type === "goal"
      ? (progress === 100 ? "completed" : "active")
      : (isEditing ? goal?.status : "active");

    onSave({
      ...(goal && { id: goal.id }),
      type,
      title,
      description,
      priority,
      ...(type === "goal" && { dueDate }),
      milestones,
      tasks,
      progress,
      status,
      ...(type === "habit" && { completedDates: goal?.completedDates ?? [] }),
    });
    onOpenChange(false);
  };

  const tabs = [
    { value: "details" as const, label: "Details" },
    {
      value: "progress" as const,
      label: (
        <span className="flex items-center gap-1.5">
          Progress
          {isEditing && type === "goal" && (
            <Badge variant="secondary" className="text-xs">
              {progress}%
            </Badge>
          )}
        </span>
      ),
    },
  ] satisfies { value: DialogTab; label: React.ReactNode }[];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col  h-[90vh] p-0 gap-0">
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
                  checked={type === "habit"}
                  onCheckedChange={(v) => setType(v ? "habit" : "goal")}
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
                <Input
                  id="title"
                  data-cy="goal-title-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    type === "habit"
                      ? "Practice keyboard daily"
                      : "Learn a new language"
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  data-cy="goal-description-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your goal..."
                  rows={10}
                />
              </div>

              <div
                className={`grid gap-4 ${type === "goal" ? "grid-cols-2" : "grid-cols-1"}`}
              >
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select
                    data-cy="goal-priority-select"
                    value={priority}
                    onValueChange={(v) => setPriority(v as Priority)}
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
                </div>

                {type === "goal" && (
                  <div className="space-y-2">
                    <Label htmlFor="dueDate">Due Date</Label>
                    <Input
                      id="dueDate"
                      data-cy="goal-due-date-input"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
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
                  {(milestones ?? []).map((m) => (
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
                    value={newMilestone}
                    onChange={(e) => setNewMilestone(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === "Enter" && (e.preventDefault(), addMilestone())
                    }
                    className="h-8 text-sm"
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
                  {(tasks ?? []).map((t) => (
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
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === "Enter" && (e.preventDefault(), addTask())
                    }
                    className="h-8 text-sm"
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
            onClick={handleSubmit}
            disabled={!isValid}
            data-cy="goal-save-button"
          >
            {isEditing ? "Save Changes" : "Create Goal"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </Dialog>
  );
}
