"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import type { Medicine } from "@/lib/types/health";
import { RootState } from "@/store/index";
import { addMedicine, updateMedicine } from "@/store/slices/health";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

interface MedicineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  medicineId?: string; // present = edit mode, absent = add mode
}

const UNITS = ["mg", "ml", "tablet", "capsule", "drop", "g", "mcg"];
const FREQUENCIES: { value: Medicine["frequency"]; label: string }[] = [
  { value: "daily", label: "Once daily" },
  { value: "twice_daily", label: "Twice daily" },
  { value: "weekly", label: "Weekly" },
];

const emptyForm = {
  name: "",
  dose: "",
  unit: "mg",
  frequency: "daily" as Medicine["frequency"],
  notes: "",
};

export function MedicineDialog({
  open,
  onOpenChange,
  medicineId,
}: MedicineDialogProps) {
  const dispatch = useDispatch();

  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  const existing = useSelector((state: RootState) =>
    medicineId
      ? state.health.medicines.find((m) => m.id === medicineId)
      : undefined,
  );

  const isEdit = !!medicineId && !!existing;

  const [form, setForm] = useState(emptyForm);

  // populate form when editing
  useEffect(() => {
    if (isEdit && existing) {
      setForm({
        name: existing.name,
        dose: existing.dose,
        unit: existing.unit,
        frequency: existing.frequency,
        notes: existing.notes ?? "",
      });
    } else {
      setForm(emptyForm);
    }
  }, [isEdit, existing, open]);

  const set =
    (key: keyof typeof emptyForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const reset = () => setForm(emptyForm);

  const handleSubmit = () => {
    if (!currentEmail) return;
    if (!form.name.trim() || !form.dose.trim()) return;

    if (isEdit && existing) {
      dispatch(
        updateMedicine({
          ...existing,
          name: form.name.trim(),
          dose: form.dose.trim(),
          unit: form.unit,
          frequency: form.frequency,
          notes: form.notes.trim() || undefined,
        }),
      );
    } else {
      dispatch(
        addMedicine({
          id: `med-${Date.now()}`,
          userEmail: currentEmail,
          name: form.name.trim(),
          dose: form.dose.trim(),
          unit: form.unit,
          frequency: form.frequency,
          notes: form.notes.trim() || undefined,
          createdAt: Date.now(),
        }),
      );
    }

    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Medicine" : "Add Medicine"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the details of your medicine."
              : "Add a medicine to track daily."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel>Name</FieldLabel>
              <Input
                placeholder="e.g. Vitamin D"
                value={form.name}
                onChange={set("name")}
              />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel>Dose</FieldLabel>
                <Input
                  placeholder="e.g. 500"
                  value={form.dose}
                  onChange={set("dose")}
                />
              </Field>
              <Field>
                <FieldLabel>Unit</FieldLabel>
                <Select
                  value={form.unit}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, unit: v }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map((u) => (
                      <SelectItem key={u} value={u}>{u}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field>
              <FieldLabel>Frequency</FieldLabel>
              <Select
                value={form.frequency}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, frequency: v as Medicine["frequency"] }))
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
                value={form.notes}
                onChange={set("notes")}
                rows={2}
              />
            </Field>
          </FieldGroup>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              reset();
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit}>
            {isEdit ? "Save Changes" : "Add Medicine"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}