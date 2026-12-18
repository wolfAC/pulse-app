import { FormCard, FormColumns } from "@/components/ui/form-card";
import React from "react";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { TimeFilter } from "@/components/ui/time-filter";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Habit, type HabitInput } from "../types";
import { ContextPicker } from "@/components/ui/context-picker";
import { HabitStats } from "./habit-stats";

const HABIT_COLORS = [
  { label: "Blue", value: "#3b82f6" },
  { label: "Violet", value: "#8b5cf6" },
  { label: "Emerald", value: "#10b981" },
  { label: "Amber", value: "#f59e0b" },
  { label: "Rose", value: "#f43f5e" },
];
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { habitSchema } from "@/lib/validation/schemas/habit.schema";
import { usePrefs } from "@/lib/prefs/usePrefs";

interface HabitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit?: Habit | null;
  onSave: (data: HabitInput) => void;
}

function HabitDialogInner({
  open,
  onOpenChange,
  habit,
  onSave,
}: HabitDialogProps) {
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const defaultContext = (activeContext === "all" ? "personal" : activeContext) as "work" | "personal";

  // Best-effort "how consistent has this habit been since it started" estimate:
  // expected check-ins scale with frequency (every day / once a week / once per
  // scheduled weekday), compared against how many check-ins actually happened.
  const completionRate = (() => {
    if (!habit) return 0;
    const daysSinceCreated = Math.max(
      1,
      Math.round((Date.now() - habit.createdAt) / 86400000),
    );
    const weeksSinceCreated = Math.max(1, daysSinceCreated / 7);
    const expected =
      habit.frequency === "daily"
        ? daysSinceCreated
        : habit.frequency === "weekly"
          ? weeksSinceCreated
          : weeksSinceCreated * Math.max(1, habit.frequencyDays?.length ?? 1);
    return Math.min(100, Math.round((habit.totalCheckIns / expected) * 100));
  })();

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { isValid, isSubmitting, errors },
  } = useForm<HabitInput>({
    resolver: zodResolver(habitSchema),
    defaultValues: {
      name: habit?.name || "",
      description: habit?.description || "",
      frequency: habit?.frequency || "daily",
      frequencyDays: habit?.frequencyDays || [],
      reminderTime: habit?.reminderTime || "",
      color: habit?.color || "#3b82f6",
      isArchived: habit?.isArchived || false,
      context: (habit?.context as "work" | "personal" | undefined) ?? defaultContext,
    },
    mode: "onChange",
  });

  const frequency = watch("frequency");
  const frequencyDays = (watch("frequencyDays") as number[]) || [];

  const onSubmit = async (data: HabitInput) => {
    try {
      await onSave(data);
      onOpenChange?.(false);
    } catch {
      // onSave already surfaces the failure via toast (owned by the
      // page/screen per this app's dialog convention) — catch here only to
      // keep the dialog open instead of navigating away on a failed save.
    }
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent
        className="max-w-lg flex flex-col h-[90vh] p-0 gap-0"
        showCloseButton={true}
      >
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate">
          <DialogTitle>{habit ? "Edit Habit" : "Add Habit"}</DialogTitle>
          <DialogDescription>
            {habit
              ? "Update habit details, frequency and reminders."
              : "Set up a daily or weekly habit."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        <form
          id="habit-dialog-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-5 [--fc-top:-1rem]"
        >
          {habit && (
            <HabitStats
              streak={habit.streak}
              longestStreak={habit.longestStreak}
              totalCheckIns={habit.totalCheckIns}
              completionRate={completionRate}
            />
          )}
          <FormColumns>
            <FormCard title="About">
              <div className="space-y-2">
                <Label>Context</Label>
                <Controller
                  control={control}
                  name="context"
                  render={({ field }) => (
                    <ContextPicker
                      value={field.value as "work" | "personal" | undefined}
                      onChange={field.onChange}
                      lockedTo={!habit && activeContext !== "all" ? activeContext : undefined}
                    />
                  )}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Habit Name</Label>
                <Controller
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <Input
                        {...field}
                        value={(field.value as string) || ""}
                        id="name"
                        placeholder="Morning Yoga"
                        data-cy="habit-name-input"
                        maxLength={80}
                        aria-invalid={!!errors.name && !!(field.value as string)}
                        aria-describedby={errors.name && (field.value as string) ? "name-error" : undefined}
                      />
                      {errors.name && (field.value as string) && (
                        <p id="name-error" role="alert" className="text-xs text-destructive">
                          {errors.name.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description (Optional)</Label>
                <Controller
                  control={control}
                  name="description"
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <Textarea
                        {...field}
                        value={(field.value as string) || ""}
                        id="description"
                        placeholder="Why is this habit important?"
                        rows={4}
                        maxLength={300}
                        aria-invalid={!!errors.description && !!(field.value as string)}
                        aria-describedby={errors.description && (field.value as string) ? "description-error" : undefined}
                      />
                      {errors.description && (field.value as string) && (
                        <p id="description-error" role="alert" className="text-xs text-destructive">
                          {errors.description.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>


            </FormCard>
            <FormCard title="Schedule">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4">
                <div className="space-y-2">
                  <Label>Frequency</Label>
                  <Controller
                    control={control}
                    name="frequency"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <Select
                          value={field.value as string}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            aria-invalid={!!errors.frequency && !!(field.value as string)}
                            aria-describedby={errors.frequency && (field.value as string) ? "frequency-error" : undefined}
                          >
                            <SelectValue placeholder="Select frequency" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="daily">Daily</SelectItem>
                            <SelectItem value="weekly">Weekly</SelectItem>
                            <SelectItem value="custom">Custom Days</SelectItem>
                          </SelectContent>
                        </Select>
                        {errors.frequency && (field.value as string) && (
                          <p id="frequency-error" role="alert" className="text-xs text-destructive">
                            {errors.frequency.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reminderTime">Reminder</Label>
                  <Controller
                    control={control}
                    name="reminderTime"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <TimeFilter
                          value={(field.value as string) || ""}
                          onChange={field.onChange}
                          dataCy="habit-reminder-time-input"
                        />
                        {errors.reminderTime && (field.value as string) && (
                          <p id="reminderTime-error" role="alert" className="text-xs text-destructive">
                            {errors.reminderTime.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="color">Color</Label>
                  <Controller
                    control={control}
                    name="color"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <Select
                          value={(field.value as string) || HABIT_COLORS[0].value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            aria-invalid={!!errors.color && !!(field.value as string)}
                            aria-describedby={errors.color && (field.value as string) ? "color-error" : undefined}
                          >
                            <SelectValue>
                              {(() => {
                                const c = HABIT_COLORS.find(
                                  (c) => c.value === field.value,
                                );
                                return c ? (
                                  <span className="flex items-center gap-2">
                                    <span
                                      className="size-3 rounded-full shrink-0"
                                      style={{ background: c.value }}
                                    />
                                    {c.label}
                                  </span>
                                ) : null;
                              })()}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {HABIT_COLORS.map((c) => (
                              <SelectItem key={c.value} value={c.value}>
                                <span className="flex items-center gap-2">
                                  <span
                                    className="size-3 rounded-full shrink-0"
                                    style={{ background: c.value }}
                                  />
                                  {c.label}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.color && (field.value as string) && (
                          <p id="color-error" role="alert" className="text-xs text-destructive">
                            {errors.color.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>
              </div>

              {frequency === "custom" && (
                <div className="flex gap-x-3 gap-y-2 flex-wrap p-3 rounded-xl bg-foreground/4">
                  {[
                    "Sunday",
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                  ].map((day, i) => (
                    <div key={day} className="flex items-center gap-2">
                      <Checkbox
                        id={`day-${i}`}
                        checked={frequencyDays.includes(i)}
                        onCheckedChange={(checked) => {
                          const next = checked
                            ? [...frequencyDays, i]
                            : frequencyDays.filter((d) => d !== i);
                          setValue("frequencyDays", next, {
                            shouldValidate: true,
                          });
                        }}
                      />
                      <Label
                        htmlFor={`day-${i}`}
                        className="text-xs cursor-pointer"
                      >
                        {day.slice(0, 3)}
                      </Label>
                    </div>
                  ))}
                </div>
              )}

              <Label
                htmlFor="isArchived"
                className="flex min-h-11 items-center gap-2 rounded-xl p-3 bg-background cursor-pointer transition-colors duration-150 ease-ios hover:bg-foreground/6"
              >
                <Checkbox
                  id="isArchived"
                  checked={watch("isArchived")}
                  onCheckedChange={(checked) => setValue("isArchived", !!checked)}
                />
                <span className="text-sm leading-none">Archive Habit</span>
              </Label>
            </FormCard>
          </FormColumns>
        </form>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button
            className="flex-1"
            type="submit"
            form="habit-dialog-form"
            disabled={!isValid || isSubmitting}
            data-cy="habit-submit-button"
          >
            Save
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function HabitDialog(props: HabitDialogProps) {
  return <HabitDialogInner key={props.habit?.id ?? "new"} {...props} />;
}
