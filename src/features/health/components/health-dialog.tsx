"use client";

import { toLocalDateKey } from "@/utils/date-key";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BigInput, FormCard } from "@/components/ui/form-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { HealthEntry } from "@/db/types";
import { FREQUENCIES, GOALS, metricTypes, UNITS, workoutTypes } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/queries";
import type { AddEntryDialogProps, HealthFormData, HealthTab, Medicine, Workout } from "@/features/health/types";
import { HealthMetricType, WorkoutType } from "@/features/health/types";
import { weekStart } from "@/features/health/utils";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import {
  generateWorkoutKey,
  isDuplicateWorkout,
} from "@/lib/validation/duplicate-checks/workout.validator";
import {
  healthFormSchema,
  healthUnionSchema,
  type HealthFormValues,
} from "@/lib/validation/schemas/health.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import Link from "next/link";
import { RadioGroup } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";

// ---------------------------------------------------------------------------
// Inner component (remounts on key change)
// ---------------------------------------------------------------------------

/** The form's values for the record being edited, or a blank one. */
function valuesFor(defaultTab: HealthTab, medicine?: Medicine, entry?: HealthEntry, workout?: Workout): HealthFormValues {
  const record = entry ?? workout;
  const blank: HealthFormValues = {
    tab: defaultTab,
    date: record ? new Date(record.createdAt).toISOString().split("T")[0] : toLocalDateKey(Date.now()),
    metricType: HealthMetricType.Steps,
    metricValue: "",
    workoutType: WorkoutType.Running,
    workoutName: "",
    workoutDuration: "",
    workoutCalories: "",
    workoutDistance: "",
    medName: "",
    medDose: "",
    medUnit: "mg",
    medFrequency: "daily",
    notes: medicine?.notes ?? record?.notes ?? "",
  };
  if (medicine) {
    return { ...blank, tab: "medicine", medName: medicine.name, medDose: medicine.dose, medUnit: medicine.unit, medFrequency: medicine.frequency };
  }
  if (entry) return { ...blank, tab: "metric", metricType: entry.type, metricValue: String(entry.value) };
  if (workout) {
    return {
      ...blank,
      tab: "workout",
      workoutType: workout.type,
      workoutName: workout.name,
      workoutDuration: String(workout.duration),
      workoutCalories: String(workout.caloriesBurned),
      workoutDistance: workout.distance !== undefined ? String(workout.distance) : "",
    };
  }
  return blank;
}

/** The kinds of a value or a workout, in a strip that scrolls sideways. */
function Kinds({ value, onChange, options, label, dataCy }: { value?: string; onChange: (v: string) => void; options: readonly { type: string; label: string }[]; label: string; dataCy: string }) {
  return (
    <RadioGroup.Root value={value} onValueChange={onChange} aria-label={label} orientation="horizontal" data-swipe-lock data-cy={dataCy} className="no-scrollbar -mx-5 mb-3 flex shrink-0 gap-1 overflow-x-auto px-5">
      {options.map((o) => (
        <RadioGroup.Item
          key={o.type}
          value={o.type}
          className="h-12 shrink-0 cursor-pointer bg-tint px-4 text-[0.9375rem] font-semibold outline-none focus-visible:underline data-[state=checked]:bg-foreground data-[state=checked]:text-background"
        >
          {o.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? <p role="alert" className="text-right text-[0.9375rem] text-destructive">{message}</p> : null;
}

/** "5:30 /km, 40% of that week's distance": what one workout was, beside its week. */
function workoutFacts(workout: Workout, all: Workout[]) {
  const from = weekStart(workout.createdAt);
  const week = all.filter((w) => weekStart(w.createdAt) === from);
  const distance = workout.distance ?? 0;
  const part = distance || workout.duration;
  const total = week.reduce((sum, w) => sum + (distance ? (w.distance ?? 0) : w.duration), 0);
  const seconds = distance ? Math.round((workout.duration * 60) / distance) : 0;
  return [
    seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} /km` : undefined,
    total ? `${Math.round((part / total) * 100)}% of that week’s ${distance ? "distance" : "time"}` : undefined,
  ].filter(Boolean).join(", ");
}

const TITLES: Record<HealthTab, { add: string; edit: string; save: string; about: string }> = {
  metric: { add: "What did you measure?", edit: "Change this value", save: "Save", about: "Your daily health values." },
  workout: { add: "What did you do?", edit: "Change this workout", save: "Save workout", about: "Time, distance and calories of a workout." },
  medicine: { add: "What do you take?", edit: "Change this medicine", save: "Save medicine", about: "A medicine to track." },
};

function HealthDialogInner({
  open,
  onOpenChange,
  medicineId,
  entryId,
  workoutId,
  defaultTab,
  onSave,
  onDelete,
}: AddEntryDialogProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const { medicines, entries, workouts } = useHealth({ userEmail: currentEmail ?? undefined });
  const [confirming, setConfirming] = useState(false);

  const existingMedicine = medicineId
    ? medicines.find((m) => m.id === medicineId)
    : undefined;
  const existingEntry = entryId
    ? entries.find((e) => e.id === entryId)
    : undefined;
  const existingWorkout = workoutId
    ? workouts.find((w) => w.id === workoutId)
    : undefined;
  const isEdit = !!(existingMedicine || existingEntry || existingWorkout);

  const {
    control,
    handleSubmit,
    setError,
    watch,
    reset,
    formState: { isSubmitting, errors },
  } = useForm<HealthFormValues>({
    resolver: zodResolver(healthFormSchema),
    defaultValues: valuesFor(defaultTab ?? "metric", existingMedicine, existingEntry, existingWorkout),
    mode: "onChange",
  });

  // The queries resolve after the first render of an edit dialog, and
  // defaultValues only apply at mount: fill the form once the record arrives.
  const hasHydratedEditData = useRef(isEdit);
  useEffect(() => {
    if (hasHydratedEditData.current || !isEdit) return;
    hasHydratedEditData.current = true;
    reset(valuesFor(defaultTab ?? "metric", existingMedicine, existingEntry, existingWorkout));
  }, [isEdit, defaultTab, existingMedicine, existingEntry, existingWorkout, reset]);

  // The record's id says what is edited, before its data is here.
  const currentTab: HealthTab = medicineId ? "medicine" : entryId ? "metric" : workoutId ? "workout" : (defaultTab ?? "metric");
  const selectedMetric = watch("metricType");

  // react-hook-form's `isValid` comes from `healthFormSchema`, which makes
  // every tab-specific field optional (so one flat schema can back all three
  // tabs) — it never reflects the CURRENT tab's actual required fields.
  // `healthUnionSchema` (also used at submit time below) is the real
  // per-tab check; mirror it here so the Save button's enabled state means
  // what it looks like it means.
  const liveValues = watch();
  const isCurrentTabValid = healthUnionSchema.safeParse(liveValues).success;

  const onReset = () => {
    onOpenChange(false);
  };

  const onSubmit: SubmitHandler<HealthFormValues> = async (data) => {
    if (!currentEmail) return;

    try {
      // Validate tab-specific requirements
      const validation = healthUnionSchema.safeParse(data);
      if (!validation.success) {
        validation.error.issues.forEach((issue) => {
          const field = issue.path[0] as keyof HealthFormValues;
          if (field) setError(field, { type: "manual", message: issue.message });
        });
        toast({
          variant: "destructive",
          title: "Validation Error",
          description:
            "Please fill in all required fields for the selected tab.",
        });
        return;
      }

      const validData = validation.data;

      // Note: the "metric" (vitals) tab has no hard-blocking pre-check here.
      // healthRepo.createEntry() upserts on date+type and reports isDuplicate,
      // which AddVitalPage.handleSave uses to show a "Record Updated" toast —
      // that's how an existing vital gets corrected/edited.
      if (!isEdit && validData.tab === "workout") {
        const key = generateWorkoutKey(
          validData.date,
          validData.workoutType,
          validData.workoutName,
        );
        if (await isDuplicateWorkout(key)) {
          toast({
            variant: "destructive",
            title: "Duplicate Record",
            description: "This workout already exists for this date.",
          });
          return;
        }
      }

      if (onSave) {
        await onSave(data as HealthFormData, data.tab);
      } else {
        throw new Error("onSave handler is required for HealthDialog");
      }
      onReset();
    } finally {
      // isSubmitting is handled automatically by react-hook-form's handleSubmit
    }
  };

  const selectedMetricConfig = metricTypes.find((m) => m.type === selectedMetric);
  const text = TITLES[currentTab];
  const recordName = existingMedicine?.name ?? existingWorkout?.name ?? "entry";
  const kind = currentTab === "metric" ? "vital" : currentTab;
  const value = Number(liveValues.metricValue);
  const goal = GOALS[selectedMetric ?? ""];
  const caption = [
    selectedMetricConfig?.unit,
    value && goal ? (value >= goal ? "goal reached" : `${Math.round((goal - value) * 10) / 10} under your goal`) : goal && `your goal is ${goal.toLocaleString()}`,
  ].filter(Boolean).join(", ");

  const remove = async () => {
    try {
      await onDelete?.();
      onReset();
    } catch {
      // The page has said why; the form stays.
    }
  };

  /** A short answer at the right of its label, with its unit. */
  const amount = (name: "workoutDuration" | "workoutDistance" | "workoutCalories", label: string, unit: string, placeholder: string) => (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <div>
            <div className="flex items-center gap-1.5">
              <Input {...field} id={name} type="number" inputMode="decimal" placeholder={placeholder} aria-invalid={!!errors[name] && !!field.value} />
              <span className="shrink-0 text-muted-foreground">{unit}</span>
            </div>
            <FieldError message={field.value ? errors[name]?.message : undefined} />
          </div>
        )}
      />
    </div>
  );

  const when = (
    <div>
      <Label htmlFor="date">When</Label>
      <Controller
        control={control}
        name="date"
        render={({ field }) => (
          <div>
            <DateFilter id="date" value={field.value ?? ""} onChange={field.onChange} variant="full" dataCy={`health-${currentTab === "workout" ? "workout" : "metric"}-date-input`} />
            <FieldError message={field.value ? errors.date?.message : undefined} />
          </div>
        )}
      />
    </div>
  );

  const note = (
    <div>
      <Label htmlFor="notes">Note</Label>
      <Controller control={control} name="notes" render={({ field }) => <Input {...field} id="notes" placeholder="None" />} />
    </div>
  );

  /** The first field: the answer to the question above. */
  const big = (name: "metricValue" | "workoutName" | "medName", label: string, placeholder: string, type = "text") => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <>
          <BigInput {...field} id={name} type={type} inputMode={type === "number" ? "decimal" : undefined} aria-label={label} placeholder={placeholder} aria-invalid={!!errors[name] && !!field.value} />
          {errors[name] && field.value && <p role="alert" className="pb-2 text-destructive">{errors[name]?.message}</p>}
        </>
      )}
    />
  );

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>{isEdit ? text.edit : text.add}</DialogTitle>
          <DialogDescription>{text.about}</DialogDescription>
        </ResponsiveDialogHeader>
        <form id="health-dialog-form" onSubmit={handleSubmit(onSubmit)} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          {currentTab === "metric" && (
            <>
              <Controller
                control={control}
                name="metricType"
                render={({ field }) => <Kinds value={field.value} onChange={field.onChange} options={metricTypes} label="What you measured" dataCy="health-metric-type" />}
              />
              {big("metricValue", `Value (${selectedMetricConfig?.unit})`, selectedMetricConfig?.placeholder ?? "0", "number")}
              <p className="pb-2 text-[0.9375rem] text-muted-foreground">{caption}</p>
              <FormCard>
                {when}
                {note}
              </FormCard>
            </>
          )}

          {currentTab === "workout" && (
            <>
              <Controller
                control={control}
                name="workoutType"
                render={({ field }) => <Kinds value={field.value} onChange={field.onChange} options={workoutTypes} label="Kind of workout" dataCy="health-workout-type" />}
              />
              {big("workoutName", "Workout name", "Morning Run")}
              {existingWorkout && <p className="pb-2 text-[0.9375rem] text-muted-foreground">{workoutFacts(existingWorkout, workouts)}</p>}
              <FormCard>
                {amount("workoutDuration", "Time", "min", "45")}
                {amount("workoutDistance", "Distance", "km", "5.0")}
                {amount("workoutCalories", "Calories", "kcal", "300")}
                {when}
                {note}
              </FormCard>
            </>
          )}

          {currentTab === "medicine" && (
            <>
              {big("medName", "Medicine name", "Vitamin D")}
              <FormCard>
                <div>
                  <Label htmlFor="medDose">Dose</Label>
                  <div>
                    <div className="flex items-center gap-3">
                      <Controller
                        control={control}
                        name="medDose"
                        render={({ field }) => <Input {...field} id="medDose" placeholder="500" aria-invalid={!!errors.medDose && !!field.value} />}
                      />
                      <Controller
                        control={control}
                        name="medUnit"
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger aria-label="Unit" className="w-auto! shrink-0">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>
                    <FieldError message={liveValues.medDose ? errors.medDose?.message : undefined} />
                  </div>
                </div>
                <div>
                  <Label htmlFor="medFrequency">How often</Label>
                  <Controller
                    control={control}
                    name="medFrequency"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="medFrequency">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FREQUENCIES.map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                {note}
              </FormCard>
            </>
          )}
        </form>

        <ResponsiveDialogFooter>
          <Button data-cy="health-submit-button" type="submit" form="health-dialog-form" size="lg" icon={<Check />} disabled={!isCurrentTabValid || isSubmitting}>
            {isSubmitting ? "Saving..." : text.save}
          </Button>
          {isEdit && onDelete && (
            <Button type="button" variant="ghost" data-cy={`${kind}-delete-button`} onClick={() => setConfirming(true)}>
              Delete
            </Button>
          )}
          {!isEdit && currentTab === "medicine" && (
            <Button variant="ghost" asChild>
              <Link href="/assistant?domain=health" replace data-cy="health-scan-prescription">Scan a prescription</Link>
            </Button>
          )}
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {recordName}?</AlertDialogTitle>
            <AlertDialogDescription>It will be removed for good.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction tone="danger" data-cy={`${kind}-confirm-delete`} onClick={remove}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ResponsiveDialog>
  );
}

// ---------------------------------------------------------------------------
// Exported wrapper — key forces full remount per medicine / new
// ---------------------------------------------------------------------------

export function HealthDialog(props: AddEntryDialogProps) {
  return (
    <HealthDialogInner
      key={props.medicineId ?? props.entryId ?? props.workoutId ?? "new"}
      {...props}
    />
  );
}
