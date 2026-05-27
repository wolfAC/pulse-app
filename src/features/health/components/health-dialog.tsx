"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NavTabs } from "@/components/ui/nav-tabs";
import { ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAppContext } from "@/contexts/app-context";
import {
  FREQUENCIES,
  metricTypes,
  tabs,
  UNITS,
  workoutTypes,
} from "@/features/health/constants";
import type {
  AddEntryDialogProps,
  HealthFormData,
  HealthTab,
} from "@/features/health/types";
import { useHealth } from "@/features/health/hooks/useHealth";
import { cn } from "@/lib/utils";
import { healthRepo } from "@/repositories/healthRepo";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

// ---------------------------------------------------------------------------
// Inner component (remounts on key change)
// ---------------------------------------------------------------------------

function HealthDialogInner({
  open,
  onOpenChange,
  medicineId,
}: AddEntryDialogProps) {
  const { currentEmail } = useAppContext();
  const { medicines } = useHealth({ userEmail: currentEmail ?? undefined });

  const existingMedicine = medicineId
    ? medicines.find((m) => m.id === medicineId)
    : undefined;
  const isEdit = !!medicineId && !!existingMedicine;

  const [tab, setTab] = useState<HealthTab>("metric");

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { isValid, isSubmitting },
  } = useForm<HealthFormData>({
    defaultValues: existingMedicine
      ? {
          date: new Date().toISOString().split("T")[0],
          metricType: "steps",
          metricValue: "",
          workoutType: "running",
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
          date: new Date().toISOString().split("T")[0],
          metricType: "steps",
          metricValue: "",
          workoutType: "running",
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

  const selectedMetric = watch("metricType");
  const selectedWorkout = watch("workoutType");

  const onReset = () => {
    onOpenChange(false);
  };

  const onSubmit = async (data: HealthFormData) => {
    if (!currentEmail) return;

    try {
      if (tab === "metric") {
        if (!data.metricValue) return;
        const config = metricTypes.find((m) => m.type === selectedMetric)!;
        await healthRepo.createEntry({
          userEmail: currentEmail,
          type: selectedMetric,
          value: parseFloat(data.metricValue),
          unit: config.unit,
          notes: data.notes || undefined,
          createdAt: new Date(data.date).toISOString(),
        });
      } else if (tab === "workout") {
        if (!data.workoutName || !data.workoutDuration || !data.workoutCalories)
          return;
        await healthRepo.createWorkout({
          userEmail: currentEmail,
          type: selectedWorkout,
          name: data.workoutName,
          duration: parseInt(data.workoutDuration),
          caloriesBurned: parseInt(data.workoutCalories),
          distance: data.workoutDistance
            ? parseFloat(data.workoutDistance)
            : undefined,
          notes: data.notes || undefined,
          createdAt: new Date(data.date).toISOString(),
        });
      } else if (tab === "medicine") {
        if (!data.medName.trim() || !data.medDose.trim()) return;
        if (isEdit && existingMedicine) {
          await healthRepo.updateMedicine(existingMedicine.id, {
            name: data.medName.trim(),
            dose: data.medDose.trim(),
            unit: data.medUnit,
            frequency: data.medFrequency,
            notes: data.notes.trim() || undefined,
          });
        } else {
          await healthRepo.createMedicine({
            userEmail: currentEmail,
            name: data.medName.trim(),
            dose: data.medDose.trim(),
            unit: data.medUnit,
            frequency: data.medFrequency,
            notes: data.medName.trim() || undefined,
          });
        }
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {isEdit ? "Edit Medicine" : "Add Health Entry"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the details of your medicine."
              : "Track your health metrics or log a workout session."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-hidden px-6 py-4 space-y-5">
          <NavTabs
            value={tab}
            onValueChange={setTab}
            tabs={tabs}
            fullWidthOnMobile
          />

          {tab === "metric" && (
            <div className="space-y-4 mt-4">
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel>Date</FieldLabel>
                  <Controller
                    control={control}
                    name="date"
                    rules={{ required: true }}
                    render={({ field }) => <Input type="date" {...field} />}
                  />
                </Field>
                <Field>
                  <FieldLabel>Metric Type</FieldLabel>
                  <div className="grid grid-cols-3 gap-2">
                    {metricTypes.map((metric) => {
                      const Icon = metric.icon;
                      return (
                        <Button
                          key={metric.type}
                          type="button"
                          variant={
                            selectedMetric === metric.type
                              ? "default"
                              : "outline"
                          }
                          className={cn(
                            "h-auto py-3 flex flex-col gap-1",
                            selectedMetric === metric.type &&
                              "ring-2 ring-primary",
                          )}
                          onClick={() => setValue("metricType", metric.type)}
                        >
                          <Icon className="size-5" />
                          <span className="text-xs">{metric.label}</span>
                        </Button>
                      );
                    })}
                  </div>
                </Field>
                <Field>
                  <FieldLabel>Value ({selectedMetricConfig?.unit})</FieldLabel>
                  <Controller
                    control={control}
                    name="metricValue"
                    rules={{ required: true }}
                    render={({ field }) => (
                      <Input
                        type="number"
                        placeholder={selectedMetricConfig?.placeholder}
                        {...field}
                      />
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

          {tab === "workout" && (
            <div className="space-y-4 mt-4">
              <FieldGroup className="gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel>Date</FieldLabel>
                    <Controller
                      control={control}
                      name="date"
                      rules={{ required: true }}
                      render={({ field }) => <Input type="date" {...field} />}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Workout Type</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutType"
                      rules={{ required: true }}
                      render={({ field }) => (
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
                      )}
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel>Workout Name</FieldLabel>
                  <Controller
                    control={control}
                    name="workoutName"
                    rules={{ required: true }}
                    render={({ field }) => (
                      <Input placeholder="e.g. Morning Run" {...field} />
                    )}
                  />
                </Field>
                <div className="grid grid-cols-3 gap-4">
                  <Field>
                    <FieldLabel>Duration (min)</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutDuration"
                      rules={{ required: true }}
                      render={({ field }) => (
                        <Input type="number" placeholder="45" {...field} />
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Calories</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutCalories"
                      rules={{ required: true }}
                      render={({ field }) => (
                        <Input type="number" placeholder="300" {...field} />
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Distance (km)</FieldLabel>
                    <Controller
                      control={control}
                      name="workoutDistance"
                      render={({ field }) => (
                        <Input type="number" placeholder="5.0" {...field} />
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

          {tab === "medicine" && (
            <div className="space-y-4 mt-4">
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel>Name</FieldLabel>
                  <Controller
                    control={control}
                    name="medName"
                    rules={{ required: true }}
                    render={({ field }) => (
                      <Input placeholder="e.g. Vitamin D" {...field} />
                    )}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel>Dose</FieldLabel>
                    <Controller
                      control={control}
                      name="medDose"
                      rules={{ required: true }}
                      render={({ field }) => (
                        <Input placeholder="e.g. 500" {...field} />
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Unit</FieldLabel>
                    <Controller
                      control={control}
                      name="medUnit"
                      rules={{ required: true }}
                      render={({ field }) => (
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
                      )}
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel>Frequency</FieldLabel>
                  <Controller
                    control={control}
                    name="medFrequency"
                    rules={{ required: true }}
                    render={({ field }) => (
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

        <DialogFooter className="px-6 py-4 shrink-0 border-t">
          <Button
            variant="outline"
            onClick={() => {
              onReset();
              onOpenChange(false);
            }}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting && !isValid}
          >
            {isSubmitting && "Saving..."}
            {!isSubmitting && (isEdit ? "Save Changes" : "Add Entry")}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Exported wrapper — key forces full remount per medicine / new
// ---------------------------------------------------------------------------

export function HealthDialog(props: AddEntryDialogProps) {
  return <HealthDialogInner key={props.medicineId ?? "new"} {...props} />;
}
