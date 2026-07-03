"use client";

import { Button } from "@/components/ui/button";
import { DateFilter } from "@/components/ui/date-filter";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NavTabs } from "@/components/ui/nav-tabs";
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
import { Textarea } from "@/components/ui/textarea";
import {
  FREQUENCIES,
  metricTypes,
  tabs,
  UNITS,
  workoutTypes,
} from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/useHealth";
import type {
  AddEntryDialogProps,
  HealthFormData,
} from "@/features/health/types";
import { HealthMetricType, WorkoutType } from "@/features/health/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import {
  generateHealthKey,
  isDuplicateHealthEntry,
} from "@/lib/validation/duplicate-checks/health.validator";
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
import { Controller, SubmitHandler, useForm } from "react-hook-form";

// ---------------------------------------------------------------------------
// Inner component (remounts on key change)
// ---------------------------------------------------------------------------

function HealthDialogInner({
  open,
  onOpenChange,
  medicineId,
  defaultTab,
  onSave,
}: AddEntryDialogProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const { medicines } = useHealth({ userEmail: currentEmail ?? undefined });

  const existingMedicine = medicineId
    ? medicines.find((m) => m.id === medicineId)
    : undefined;
  const isEdit = !!medicineId && !!existingMedicine;

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { isValid, isSubmitting, errors },
  } = useForm<HealthFormValues>({
    resolver: zodResolver(healthFormSchema),
    defaultValues: existingMedicine
      ? {
          tab: "medicine",
          date: new Date().toISOString().split("T")[0],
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
      : {
          tab: defaultTab ?? "metric",
          date: new Date().toISOString().split("T")[0],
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

  const currentTab = watch("tab");
  const selectedMetric = watch("metricType");

  const onReset = () => {
    onOpenChange(false);
  };

  const onSubmit: SubmitHandler<HealthFormValues> = async (data) => {
    if (!currentEmail) return;

    try {
      // Validate tab-specific requirements
      const validation = healthUnionSchema.safeParse(data);
      if (!validation.success) {
        toast({
          variant: "destructive",
          title: "Validation Error",
          description:
            "Please fill in all required fields for the selected tab.",
        });
        return;
      }

      const validData = validation.data;

      if (!isEdit) {
        if (validData.tab === "metric") {
          const key = generateHealthKey(validData.date, validData.metricType);
          if (await isDuplicateHealthEntry(key)) {
            toast({
              variant: "destructive",
              title: "Duplicate Record",
              description: "This health entry already exists for this date.",
            });
            return;
          }
        } else if (validData.tab === "workout") {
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
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {currentTab === "medicine"
              ? isEdit
                ? "Edit Medicine"
                : "Add Medicine"
              : currentTab === "workout"
                ? "Add Workout"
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
                ? "Log a workout session and track your fitness activity."
                : "Track your daily health metrics and vitals."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-hidden px-6 py-4 space-y-5">
          <NavTabs
            value={currentTab}
            onValueChange={(val) => setValue("tab", val)}
            tabs={tabs}
            fullWidthOnMobile
          />
          {currentTab === "metric" && (
            <div className="space-y-4 mt-4">
              <FieldGroup className="gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel>Metric Type</FieldLabel>
                    <Controller
                      control={control}
                      name="metricType"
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
                              {metricTypes.map((metric) => (
                                <SelectItem
                                  key={metric.type}
                                  value={metric.type}
                                >
                                  <div className="flex items-center gap-2">
                                    <metric.icon className="size-4" />
                                    {metric.label}
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {errors.metricType && (
                            <p className="text-xs text-destructive">
                              {errors.metricType.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Date</FieldLabel>
                    <Controller
                      control={control}
                      name="date"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <DateFilter
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            variant="full"
                            dataCy="health-metric-date-input"
                          />
                          {errors.date && (
                            <p className="text-xs text-destructive">
                              {errors.date.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel>Value ({selectedMetricConfig?.unit})</FieldLabel>
                  <Controller
                    control={control}
                    name="metricValue"
                    render={({ field }) => (
                      <div className="space-y-1">
                        <Input
                          type="number"
                          placeholder={selectedMetricConfig?.placeholder}
                          {...field}
                        />
                        {errors.metricValue && (
                          <p className="text-xs text-destructive">
                            {errors.metricValue.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </Field>
                <Field>
                  <FieldLabel>Notes (optional)</FieldLabel>
                  <Controller
                    control={control}
                    name="notes"
                    render={({ field }) => (
                      <Textarea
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
            <div className="space-y-4 mt-4">
              <FieldGroup className="gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel>Date</FieldLabel>
                    <Controller
                      control={control}
                      name="date"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <DateFilter
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            variant="full"
                            dataCy="health-workout-date-input"
                          />
                          {errors.date && (
                            <p className="text-xs text-destructive">
                              {errors.date.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Workout Type</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutType"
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
                              {workoutTypes.map((type) => (
                                <SelectItem key={type.type} value={type.type}>
                                  <div className="flex items-center gap-2">
                                    <type.icon className="size-4" />
                                    {type.label}
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {errors.workoutType && (
                            <p className="text-xs text-destructive">
                              {errors.workoutType.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel>Workout Name</FieldLabel>
                  <Controller
                    control={control}
                    name="workoutName"
                    render={({ field }) => (
                      <div className="space-y-1">
                        <Input placeholder="e.g. Morning Run" {...field} />
                        {errors.workoutName && (
                          <p className="text-xs text-destructive">
                            {errors.workoutName.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </Field>
                <div className="grid grid-cols-3 gap-4">
                  <Field>
                    <FieldLabel>Duration (min)</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutDuration"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input type="number" placeholder="45" {...field} />
                          {errors.workoutDuration && (
                            <p className="text-xs text-destructive">
                              {errors.workoutDuration.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Calories</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutCalories"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input type="number" placeholder="300" {...field} />
                          {errors.workoutCalories && (
                            <p className="text-xs text-destructive">
                              {errors.workoutCalories.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Distance (km)</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutDistance"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input type="number" placeholder="5.0" {...field} />
                          {errors.workoutDistance && (
                            <p className="text-xs text-destructive">
                              {errors.workoutDistance.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel>Notes (optional)</FieldLabel>
                  <Controller
                    control={control}
                    name="notes"
                    render={({ field }) => (
                      <Textarea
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
            <div className="space-y-4 mt-4">
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel>Name</FieldLabel>
                  <Controller
                    control={control}
                    name="medName"
                    render={({ field }) => (
                      <div className="space-y-1">
                        <Input placeholder="e.g. Vitamin D" {...field} />
                        {errors.medName && (
                          <p className="text-xs text-destructive">
                            {errors.medName.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </Field>
                <div className="grid grid-cols-3 gap-4">
                  <Field>
                    <FieldLabel>Dose</FieldLabel>
                    <Controller
                      control={control}
                      name="medDose"
                      render={({ field }) => (
                        <div className="space-y-1">
                          <Input placeholder="e.g. 500" {...field} />
                          {errors.medDose && (
                            <p className="text-xs text-destructive">
                              {errors.medDose.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Unit</FieldLabel>
                    <Controller
                      control={control}
                      name="medUnit"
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
                              {UNITS.map((u) => (
                                <SelectItem key={u} value={u}>
                                  {u}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {errors.medUnit && (
                            <p className="text-xs text-destructive">
                              {errors.medUnit.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Frequency</FieldLabel>
                    <Controller
                      control={control}
                      name="medFrequency"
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
                              {FREQUENCIES.map((f) => (
                                <SelectItem key={f.value} value={f.value}>
                                  {f.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {errors.medFrequency && (
                            <p className="text-xs text-destructive">
                              {errors.medFrequency.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel>Notes (optional)</FieldLabel>
                  <Controller
                    control={control}
                    name="notes"
                    render={({ field }) => (
                      <Textarea
                        placeholder="e.g. Take after food"
                        {...field}
                        rows={2}
                      />
                    )}
                  />
                </Field>
              </FieldGroup>
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button
            variant="outline"
            className="flex-1"
            onClick={onReset}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            data-cy="health-submit-button"
            className="flex-1"
            onClick={handleSubmit(onSubmit)}
            disabled={!isValid || isSubmitting}
          >
            {isSubmitting && "Saving..."}
            {!isSubmitting && (isEdit ? "Save Changes" : "Add Entry")}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

// ---------------------------------------------------------------------------
// Exported wrapper — key forces full remount per medicine / new
// ---------------------------------------------------------------------------

export function HealthDialog(props: AddEntryDialogProps) {
  return <HealthDialogInner key={props.medicineId ?? "new"} {...props} />;
}
