"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { NavTabs } from "@/components/ui/nav-tabs";
import type {
  HealthMetricType,
  WorkoutType,
  Medicine,
} from "@/lib/types/health";
import { cn } from "@/lib/utils";
import { RootState } from "@/store/index";
import {
  addEntry,
  addWorkout,
  addMedicine,
  updateMedicine,
} from "@/store/slices/health";
import {
  Bike,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Moon,
  PersonStanding,
  Scale,
  Waves,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

interface AddEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  medicineId?: string;
}

const UNITS = ["mg", "ml", "tablet", "capsule", "drop", "g", "mcg"];
const FREQUENCIES: { value: Medicine["frequency"]; label: string }[] = [
  { value: "daily", label: "Once daily" },
  { value: "twice_daily", label: "Twice daily" },
  { value: "weekly", label: "Weekly" },
];

const metricTypes = [
  {
    type: "sleep" as HealthMetricType,
    icon: Moon,
    label: "Sleep",
    unit: "hours",
    placeholder: "7.5",
  },
  {
    type: "steps" as HealthMetricType,
    icon: Footprints,
    label: "Steps",
    unit: "steps",
    placeholder: "10000",
  },
  {
    type: "calories" as HealthMetricType,
    icon: Flame,
    label: "Calories",
    unit: "kcal",
    placeholder: "2000",
  },
  {
    type: "water" as HealthMetricType,
    icon: Droplets,
    label: "Water",
    unit: "L",
    placeholder: "2.5",
  },
  {
    type: "heart_rate" as HealthMetricType,
    icon: Heart,
    label: "Heart Rate",
    unit: "bpm",
    placeholder: "72",
  },
  {
    type: "weight" as HealthMetricType,
    icon: Scale,
    label: "Weight",
    unit: "kg",
    placeholder: "70",
  },
];

const workoutTypes = [
  { type: "running" as WorkoutType, icon: Footprints, label: "Running" },
  { type: "cycling" as WorkoutType, icon: Bike, label: "Cycling" },
  { type: "swimming" as WorkoutType, icon: Waves, label: "Swimming" },
  { type: "strength" as WorkoutType, icon: Dumbbell, label: "Strength" },
  { type: "yoga" as WorkoutType, icon: PersonStanding, label: "Yoga" },
  { type: "hiit" as WorkoutType, icon: Zap, label: "HIIT" },
];

const emptyForm = {
  value: "",
  duration: "",
  calories: "",
  distance: "",
  workoutName: "",
  notes: "",
};

const tabs = [
  { value: "metric" as const, label: "Health Metric" },
  { value: "workout" as const, label: "Workout" },
  { value: "medicine" as const, label: "Medicine" },
];

type HealthTab = "metric" | "workout" | "medicine";

export function HealthDialog({
  open,
  onOpenChange,
  medicineId,
}: AddEntryDialogProps) {
  const dispatch = useDispatch();

  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  const existingMedicine = useSelector((state: RootState) =>
    medicineId
      ? state.health.medicines.find((m) => m.id === medicineId)
      : undefined,
  );

  const isEdit = !!medicineId && !!existingMedicine;

  const [tab, setTab] = useState<HealthTab>("metric");
  const [selectedMetric, setSelectedMetric] =
    useState<HealthMetricType>("steps");
  const [selectedWorkout, setSelectedWorkout] =
    useState<WorkoutType>("running");
  const [form, setForm] = useState(emptyForm);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Medicine form state
  const [medForm, setMedForm] = useState({
    name: "",
    dose: "",
    unit: "mg",
    frequency: "daily" as Medicine["frequency"],
    notes: "",
  });

  useEffect(() => {
    if (isEdit && existingMedicine) {
      setTab("medicine");
      setMedForm({
        name: existingMedicine.name,
        dose: existingMedicine.dose,
        unit: existingMedicine.unit,
        frequency: existingMedicine.frequency,
        notes: existingMedicine.notes ?? "",
      });
    } else {
      if (!open) {
        setTab("metric");
        setMedForm({
          name: "",
          dose: "",
          unit: "mg",
          frequency: "daily",
          notes: "",
        });
      }
    }
  }, [isEdit, existingMedicine, open]);

  const set =
    (key: keyof typeof emptyForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const reset = () => {
    setForm(emptyForm);
    setDate(new Date().toISOString().split("T")[0]);
  };

  const handleSubmit = async () => {
    if (!currentEmail) return;
    setIsSubmitting(true);

    try {
      if (tab === "metric") {
        if (!form.value) return;
        const config = metricTypes.find((m) => m.type === selectedMetric)!;
        dispatch(
          addEntry({
            id: Date.now().toString(),
            userEmail: currentEmail,
            createdAt: +new Date(),
            type: selectedMetric,
            value: parseFloat(form.value),
            unit: config.unit,
            notes: form.notes || undefined,
          }),
        );
      } else if (tab === "workout") {
        if (!form.workoutName || !form.duration || !form.calories) return;
        dispatch(
          addWorkout({
            id: Date.now().toString(),
            userEmail: currentEmail,
            type: selectedWorkout,
            name: form.workoutName,
            duration: parseInt(form.duration),
            caloriesBurned: parseInt(form.calories),
            distance: form.distance ? parseFloat(form.distance) : undefined,
            notes: form.notes || undefined,
            createdAt: +new Date(),
          }),
        );
      } else if (tab === "medicine") {
        if (!medForm.name.trim() || !medForm.dose.trim()) return;
        if (isEdit && existingMedicine) {
          dispatch(
            updateMedicine({
              ...existingMedicine,
              name: medForm.name.trim(),
              dose: medForm.dose.trim(),
              unit: medForm.unit,
              frequency: medForm.frequency,
              notes: medForm.notes.trim() || undefined,
            }),
          );
        } else {
          dispatch(
            addMedicine({
              id: `med-${Date.now()}`,
              userEmail: currentEmail,
              name: medForm.name.trim(),
              dose: medForm.dose.trim(),
              unit: medForm.unit,
              frequency: medForm.frequency,
              notes: medForm.notes.trim() || undefined,
              createdAt: Date.now(),
            }),
          );
        }
      }
      reset();
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedMetricConfig = metricTypes.find(
    (m) => m.type === selectedMetric,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col  h-[90vh] p-0 gap-0">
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
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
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
                          onClick={() => setSelectedMetric(metric.type)}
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
                  <Input
                    type="number"
                    placeholder={selectedMetricConfig?.placeholder}
                    value={form.value}
                    onChange={set("value")}
                  />
                </Field>
                <Field>
                  <FieldLabel>Notes (optional)</FieldLabel>
                  <Textarea
                    placeholder="Add any notes..."
                    value={form.notes}
                    onChange={set("notes")}
                    rows={2}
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
                    <Input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Workout Type</FieldLabel>
                    <Select
                      value={selectedWorkout}
                      onValueChange={(v) =>
                        setSelectedWorkout(v as WorkoutType)
                      }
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
                  </Field>
                </div>
                <Field>
                  <FieldLabel>Workout Name</FieldLabel>
                  <Input
                    placeholder="e.g. Morning Run"
                    value={form.workoutName}
                    onChange={set("workoutName")}
                  />
                </Field>
                <div className="grid grid-cols-3 gap-4">
                  <Field>
                    <FieldLabel>Duration (min)</FieldLabel>
                    <Input
                      type="number"
                      placeholder="45"
                      value={form.duration}
                      onChange={set("duration")}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Calories</FieldLabel>
                    <Input
                      type="number"
                      placeholder="300"
                      value={form.calories}
                      onChange={set("calories")}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Distance (km)</FieldLabel>
                    <Input
                      type="number"
                      placeholder="5.0"
                      value={form.distance}
                      onChange={set("distance")}
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel>Notes (optional)</FieldLabel>
                  <Textarea
                    placeholder="How was your workout?"
                    value={form.notes}
                    onChange={set("notes")}
                    rows={2}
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
                  <Input
                    placeholder="e.g. Vitamin D"
                    value={medForm.name}
                    onChange={(e) =>
                      setMedForm((f) => ({ ...f, name: e.target.value }))
                    }
                  />
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel>Dose</FieldLabel>
                    <Input
                      placeholder="e.g. 500"
                      value={medForm.dose}
                      onChange={(e) =>
                        setMedForm((f) => ({ ...f, dose: e.target.value }))
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Unit</FieldLabel>
                    <Select
                      value={medForm.unit}
                      onValueChange={(v) =>
                        setMedForm((f) => ({ ...f, unit: v }))
                      }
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
                  </Field>
                </div>
                <Field>
                  <FieldLabel>Frequency</FieldLabel>
                  <Select
                    value={medForm.frequency}
                    onValueChange={(v) =>
                      setMedForm((f) => ({
                        ...f,
                        frequency: v as Medicine["frequency"],
                      }))
                    }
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
                </Field>
                <Field>
                  <FieldLabel>Notes (optional)</FieldLabel>
                  <Textarea
                    placeholder="e.g. Take after food"
                    value={medForm.notes}
                    onChange={(e) =>
                      setMedForm((f) => ({ ...f, notes: e.target.value }))
                    }
                    rows={2}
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
              reset();
              onOpenChange(false);
            }}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting && "Saving..."}
            {!isSubmitting && (isEdit ? "Save Changes" : "Add Entry")}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </Dialog>
  );
}
