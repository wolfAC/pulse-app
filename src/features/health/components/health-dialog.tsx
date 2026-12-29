"use client";

import { toLocalDateKey } from "@/utils/date-key";
import { Button } from "@/components/ui/button";
import { DateFilter } from "@/components/ui/date-filter";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NavTabs } from "@/components/ui/nav-tabs";
import { useIsMobile } from "@/hooks/use-mobile";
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
import {
  FREQUENCIES,
  metricTypes,
  tabs,
  UNITS,
  workoutTypes,
} from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/queries";
import type {
  AddEntryDialogProps,
  HealthFormData,
} from "@/features/health/types";
import { HealthMetricType, WorkoutType } from "@/features/health/types";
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
import { useEffect, useRef } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";

// ---------------------------------------------------------------------------
// Inner component (remounts on key change)
// ---------------------------------------------------------------------------

function HealthDialogInner({
  open,
  onOpenChange,
  medicineId,
  entryId,
  workoutId,
  defaultTab,
  onSave,
}: AddEntryDialogProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const { medicines, entries, workouts } = useHealth({ userEmail: currentEmail ?? undefined });

  const existingMedicine = medicineId
    ? medicines.find((m) => m.id === medicineId)
    : undefined;
  const existingEntry = entryId
    ? entries.find((e) => e.id === entryId)
    : undefined;
  const existingWorkout = workoutId
    ? workouts.find((w) => w.id === workoutId)
    : undefined;
  const isEdit =
    (!!medicineId && !!existingMedicine) ||
    (!!entryId && !!existingEntry) ||
    (!!workoutId && !!existingWorkout);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    watch,
    reset,
    formState: { isSubmitting, errors },
  } = useForm<HealthFormValues>({
    resolver: zodResolver(healthFormSchema),
    defaultValues: existingMedicine
      ? {
          tab: "medicine",
          date: toLocalDateKey(Date.now()),
          metricType: HealthMetricType.Steps,
          metricValue: "",
          workoutType: WorkoutType.Running,
          workoutName: "",
          workoutDuration: "",
          workoutCalories: "",
          workoutDistance: "",
          medName: existingMedicine.name,
          medDose: existingMedicine.dose,
          medUnit: existingMedicine.unit,
          medFrequency: existingMedicine.frequency,
          notes: existingMedicine.notes ?? "",
        }
      : existingEntry
        ? {
            tab: "metric",
            date: new Date(existingEntry.createdAt).toISOString().split("T")[0],
            metricType: existingEntry.type,
            metricValue: String(existingEntry.value),
            workoutType: WorkoutType.Running,
            workoutName: "",
            workoutDuration: "",
            workoutCalories: "",
            workoutDistance: "",
            medName: "",
            medDose: "",
            medUnit: "mg",
            medFrequency: "daily",
            notes: existingEntry.notes ?? "",
          }
        : existingWorkout
          ? {
              tab: "workout",
              date: new Date(existingWorkout.createdAt).toISOString().split("T")[0],
              metricType: HealthMetricType.Steps,
              metricValue: "",
              workoutType: existingWorkout.type,
              workoutName: existingWorkout.name,
              workoutDuration: String(existingWorkout.duration),
              workoutCalories: String(existingWorkout.caloriesBurned),
              workoutDistance: existingWorkout.distance !== undefined ? String(existingWorkout.distance) : "",
              medName: "",
              medDose: "",
              medUnit: "mg",
              medFrequency: "daily",
              notes: existingWorkout.notes ?? "",
            }
          : {
            tab: defaultTab ?? "metric",
            date: toLocalDateKey(Date.now()),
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
            notes: "",
          },
    mode: "onChange",
  });

  // useHealth's live queries resolve asynchronously, so on the first render of
  // an edit dialog `existingMedicine`/`existingEntry` may still be undefined
  // even though `medicineId`/`entryId` was passed — useForm's defaultValues is
  // only applied once at mount, so once the record actually loads we need to
  // explicitly hydrate the form with reset() or the fields stay blank.
  const hasHydratedEditData = useRef(!!existingMedicine || !!existingEntry || !!existingWorkout);
  useEffect(() => {
    if (hasHydratedEditData.current) return;
    if (existingMedicine) {
      hasHydratedEditData.current = true;
      reset({
        tab: "medicine",
        date: toLocalDateKey(Date.now()),
        metricType: HealthMetricType.Steps,
        metricValue: "",
        workoutType: WorkoutType.Running,
        workoutName: "",
        workoutDuration: "",
        workoutCalories: "",
        workoutDistance: "",
        medName: existingMedicine.name,
        medDose: existingMedicine.dose,
        medUnit: existingMedicine.unit,
        medFrequency: existingMedicine.frequency,
        notes: existingMedicine.notes ?? "",
      });
    } else if (existingEntry) {
      hasHydratedEditData.current = true;
      reset({
        tab: "metric",
        date: new Date(existingEntry.createdAt).toISOString().split("T")[0],
        metricType: existingEntry.type,
        metricValue: String(existingEntry.value),
        workoutType: WorkoutType.Running,
        workoutName: "",
        workoutDuration: "",
        workoutCalories: "",
        workoutDistance: "",
        medName: "",
        medDose: "",
        medUnit: "mg",
        medFrequency: "daily",
        notes: existingEntry.notes ?? "",
      });
    } else if (existingWorkout) {
      hasHydratedEditData.current = true;
      reset({
        tab: "workout",
        date: new Date(existingWorkout.createdAt).toISOString().split("T")[0],
        metricType: HealthMetricType.Steps,
        metricValue: "",
        workoutType: existingWorkout.type,
        workoutName: existingWorkout.name,
        workoutDuration: String(existingWorkout.duration),
        workoutCalories: String(existingWorkout.caloriesBurned),
        workoutDistance: existingWorkout.distance !== undefined ? String(existingWorkout.distance) : "",
        medName: "",
        medDose: "",
        medUnit: "mg",
        medFrequency: "daily",
        notes: existingWorkout.notes ?? "",
      });
    }
  }, [existingMedicine, existingEntry, existingWorkout, reset]);

  const currentTab = watch("tab");
  const selectedMetric = watch("metricType");

  // Every route that opens this dialog is scoped to exactly one entity type
  // (edit routes via isEdit, add routes via defaultTab) — the page-level
  // onSave handler only ever persists the tab it was built for, so letting
  // the user switch tabs mid-edit/add would silently discard whatever they
  // entered. Lock the switcher down to the single active tab in that case.
  const isTabLocked = isEdit || !!defaultTab;
  const visibleTabs = isTabLocked ? tabs.filter((t) => t.value === currentTab) : tabs;
  const isNarrow = useIsMobile();
  const showTabs = !(!isEdit && (defaultTab === "metric" || defaultTab === "workout" || defaultTab === "medicine"));
  // Wide screens put the tabs at the end of the page title; phones keep them above the form.
  const tabsNav = (
    <NavTabs
      value={currentTab}
      onValueChange={(val) => setValue("tab", val)}
      tabs={visibleTabs}
      fullWidthOnMobile
    />
  );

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

  const selectedMetricConfig = metricTypes.find(
    (m) => m.type === selectedMetric,
  );

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader
          className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate"
          actions={showTabs && !isNarrow ? tabsNav : undefined}
        >
          <DialogTitle>
            {currentTab === "medicine"
              ? isEdit
                ? "Edit Medicine"
                : "Add Medicine"
              : currentTab === "workout"
                ? isEdit
                  ? "Edit Workout"
                  : "Add Workout"
                : isEdit
                  ? "Edit Vital"
                  : "Add Vital"}
          </DialogTitle>
          <DialogDescription>
            {currentTab === "medicine"
              ? isEdit
                ? "Update the details of your medicine."
                : "Set up a new medicine to track your intake."
              : currentTab === "workout"
                ? isEdit
                  ? "Update the details of this workout session."
                  : "Log a workout and track your fitness."
                : isEdit
                  ? "Update the details of this vital reading."
                  : "Track your daily health metrics and vitals."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        {/* On phones the tab switch is pinned above the form: only the fields below it scroll. */}
        {showTabs && isNarrow && <div className="shrink-0 px-4 pt-4">{tabsNav}</div>}
        <form
          id="health-dialog-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto px-4 md:px-6 pb-4 pt-0 md:pt-4 space-y-5"
        >
          {currentTab === "metric" && (
            <div className="space-y-5 mt-4">
              <FieldGroup className="gap-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <Field className="gap-2">
                    <FieldLabel htmlFor="metricType">Metric Type</FieldLabel>
                    <Controller
                      control={control}
                      name="metricType"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger
                              id="metricType"
                              aria-invalid={!!errors.metricType && !!field.value}
                              aria-describedby={
                                errors.metricType && field.value
                                  ? "metricType-error"
                                  : undefined
                              }
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {metricTypes.map((metric) => (
                                <SelectItem
                                  key={metric.type}
                                  value={metric.type}
                                >
                                  <div className="flex items-center gap-2">
                                    <metric.icon className={`size-4 ${metric.color}`} aria-hidden="true" />
                                    {metric.label}
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {errors.metricType && field.value && (
                            <p
                              id="metricType-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.metricType.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field className="gap-2">
                    <FieldLabel htmlFor="date">Date</FieldLabel>
                    <Controller
                      control={control}
                      name="date"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <DateFilter
                            id="date"
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            variant="full"
                            dataCy="health-metric-date-input"
                          />
                          {errors.date && field.value && (
                            <p
                              id="date-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.date.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                </div>
                <Field className="gap-2">
                  <FieldLabel htmlFor="metricValue">Value ({selectedMetricConfig?.unit})</FieldLabel>
                  <Controller
                    control={control}
                    name="metricValue"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <Input
                          id="metricValue"
                          type="number"
                          placeholder={selectedMetricConfig?.placeholder}
                          aria-invalid={!!errors.metricValue && !!field.value}
                          aria-describedby={
                            errors.metricValue && field.value
                              ? "metricValue-error"
                              : undefined
                          }
                          {...field}
                        />
                        {errors.metricValue && field.value && (
                          <p
                            id="metricValue-error"
                            role="alert"
                            className="text-xs text-destructive"
                          >
                            {errors.metricValue.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </Field>
                <Field className="gap-2">
                  <FieldLabel htmlFor="notes">Notes (optional)</FieldLabel>
                  <Controller
                    control={control}
                    name="notes"
                    render={({ field }) => (
                      <Textarea
                        id="notes"
                        placeholder="Add any notes..."
                        {...field}
                        rows={2}
                      />
                    )}
                  />
                </Field>
              </FieldGroup>
            </div>
          )}

          {currentTab === "workout" && (
            <div className="space-y-5 mt-4">
              <FieldGroup className="gap-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <Field className="gap-2">
                    <FieldLabel htmlFor="date">Date</FieldLabel>
                    <Controller
                      control={control}
                      name="date"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <DateFilter
                            id="date"
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            variant="full"
                            dataCy="health-workout-date-input"
                          />
                          {errors.date && field.value && (
                            <p
                              id="date-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.date.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field className="gap-2">
                    <FieldLabel htmlFor="workoutType">Workout Type</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutType"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger
                              id="workoutType"
                              aria-invalid={!!errors.workoutType && !!field.value}
                              aria-describedby={
                                errors.workoutType && field.value
                                  ? "workoutType-error"
                                  : undefined
                              }
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {workoutTypes.map((type) => (
                                <SelectItem key={type.type} value={type.type}>
                                  <div className="flex items-center gap-2">
                                    <type.icon className="size-4" aria-hidden="true" />
                                    {type.label}
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {errors.workoutType && field.value && (
                            <p
                              id="workoutType-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.workoutType.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                </div>
                <Field className="gap-2">
                  <FieldLabel htmlFor="workoutName">Workout Name</FieldLabel>
                  <Controller
                    control={control}
                    name="workoutName"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <Input
                          id="workoutName"
                          placeholder="Morning Run"
                          aria-invalid={!!errors.workoutName && !!field.value}
                          aria-describedby={
                            errors.workoutName && field.value
                              ? "workoutName-error"
                              : undefined
                          }
                          {...field}
                        />
                        {errors.workoutName && field.value && (
                          <p
                            id="workoutName-error"
                            role="alert"
                            className="text-xs text-destructive"
                          >
                            {errors.workoutName.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </Field>
                <div className="grid grid-cols-3 gap-5">
                  <Field className="gap-2">
                    <FieldLabel htmlFor="workoutDuration">Duration (min)</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutDuration"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <Input
                            id="workoutDuration"
                            type="number"
                            placeholder="45"
                            aria-invalid={!!errors.workoutDuration && !!field.value}
                            aria-describedby={
                              errors.workoutDuration && field.value
                                ? "workoutDuration-error"
                                : undefined
                            }
                            {...field}
                          />
                          {errors.workoutDuration && field.value && (
                            <p
                              id="workoutDuration-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.workoutDuration.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field className="gap-2">
                    <FieldLabel htmlFor="workoutCalories">Calories</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutCalories"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <Input
                            id="workoutCalories"
                            type="number"
                            placeholder="300"
                            aria-invalid={!!errors.workoutCalories && !!field.value}
                            aria-describedby={
                              errors.workoutCalories && field.value
                                ? "workoutCalories-error"
                                : undefined
                            }
                            {...field}
                          />
                          {errors.workoutCalories && field.value && (
                            <p
                              id="workoutCalories-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.workoutCalories.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field className="gap-2">
                    <FieldLabel htmlFor="workoutDistance">Distance (km)</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutDistance"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <Input
                            id="workoutDistance"
                            type="number"
                            placeholder="5.0"
                            aria-invalid={!!errors.workoutDistance && !!field.value}
                            aria-describedby={
                              errors.workoutDistance && field.value
                                ? "workoutDistance-error"
                                : undefined
                            }
                            {...field}
                          />
                          {errors.workoutDistance && field.value && (
                            <p
                              id="workoutDistance-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.workoutDistance.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                </div>
                <Field className="gap-2">
                  <FieldLabel htmlFor="notes">Notes (optional)</FieldLabel>
                  <Controller
                    control={control}
                    name="notes"
                    render={({ field }) => (
                      <Textarea
                        id="notes"
                        placeholder="How was your workout?"
                        {...field}
                        rows={2}
                      />
                    )}
                  />
                </Field>
              </FieldGroup>
            </div>
          )}

          {currentTab === "medicine" && (
            <div className="space-y-5 mt-4">
              <FieldGroup className="gap-5">
                <Field className="gap-2">
                  <FieldLabel htmlFor="medName">Name</FieldLabel>
                  <Controller
                    control={control}
                    name="medName"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <Input
                          id="medName"
                          placeholder="Vitamin D"
                          aria-invalid={!!errors.medName && !!field.value}
                          aria-describedby={
                            errors.medName && field.value ? "medName-error" : undefined
                          }
                          {...field}
                        />
                        {errors.medName && field.value && (
                          <p
                            id="medName-error"
                            role="alert"
                            className="text-xs text-destructive"
                          >
                            {errors.medName.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </Field>
                <div className="grid grid-cols-3 gap-5">
                  <Field className="gap-2">
                    <FieldLabel htmlFor="medDose">Dose</FieldLabel>
                    <Controller
                      control={control}
                      name="medDose"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <Input
                            id="medDose"
                            placeholder="500"
                            aria-invalid={!!errors.medDose && !!field.value}
                            aria-describedby={
                              errors.medDose && field.value ? "medDose-error" : undefined
                            }
                            {...field}
                          />
                          {errors.medDose && field.value && (
                            <p
                              id="medDose-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.medDose.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field className="gap-2">
                    <FieldLabel htmlFor="medUnit">Unit</FieldLabel>
                    <Controller
                      control={control}
                      name="medUnit"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger
                              id="medUnit"
                              aria-invalid={!!errors.medUnit && !!field.value}
                              aria-describedby={
                                errors.medUnit && field.value ? "medUnit-error" : undefined
                              }
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {UNITS.map((u) => (
                                <SelectItem key={u} value={u}>
                                  {u}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {errors.medUnit && field.value && (
                            <p
                              id="medUnit-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.medUnit.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field className="gap-2">
                    <FieldLabel htmlFor="medFrequency">Frequency</FieldLabel>
                    <Controller
                      control={control}
                      name="medFrequency"
                      render={({ field }) => (
                        <div className="space-y-1.5">
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger
                              id="medFrequency"
                              aria-invalid={!!errors.medFrequency && !!field.value}
                              aria-describedby={
                                errors.medFrequency && field.value
                                  ? "medFrequency-error"
                                  : undefined
                              }
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {FREQUENCIES.map((f) => (
                                <SelectItem key={f.value} value={f.value}>
                                  {f.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {errors.medFrequency && field.value && (
                            <p
                              id="medFrequency-error"
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {errors.medFrequency.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                </div>
                <Field className="gap-2">
                  <FieldLabel htmlFor="notes">Notes (optional)</FieldLabel>
                  <Controller
                    control={control}
                    name="notes"
                    render={({ field }) => (
                      <Textarea
                        id="notes"
                        placeholder="Take after food"
                        {...field}
                        rows={2}
                      />
                    )}
                  />
                </Field>
              </FieldGroup>
            </div>
          )}
        </form>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button
            data-cy="health-submit-button"
            type="submit"
            form="health-dialog-form"
            className="flex-1"
            disabled={!isCurrentTabValid || isSubmitting}
          >
            {isSubmitting && "Saving..."}
            {!isSubmitting && "Save"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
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
