"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Medicine } from "@/lib/types/health";
import type { RootState } from "@/store/index";
import {
  deleteMedicine,
  logMedicine,
  unLogMedicine,
} from "@/store/slices/health";
import { MedicineDialog } from "@/components/health/medicine-dialog";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Pill,
  Plus,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

interface MedicinesSectionProps {
  userEmail: string | null;
}

function toDateStr(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDateLabel(dateStr: string) {
  const today = toDateStr(new Date());
  const yesterday = toDateStr(new Date(Date.now() - 86400000));
  if (dateStr === today) return "Today";
  if (dateStr === yesterday) return "Yesterday";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

const FREQUENCY_LABELS: Record<Medicine["frequency"], string> = {
  daily: "Once daily",
  twice_daily: "Twice daily",
  weekly: "Weekly",
};

export function MedicinesSection({ userEmail }: MedicinesSectionProps) {
  const dispatch = useDispatch();

  const allMedicines = useSelector(
    (state: RootState) => state.health.medicines ?? [],
  );
  const allLogs = useSelector(
    (state: RootState) => state.health.medicineLogs ?? [],
  );

  const medicines = useMemo(
    () => allMedicines.filter((m) => m.userEmail === userEmail),
    [allMedicines, userEmail],
  );
  const logs = useMemo(
    () => allLogs.filter((l) => l.userEmail === userEmail),
    [allLogs, userEmail],
  );

  // dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();

  const openAdd = () => {
    setEditingId(undefined);
    setDialogOpen(true);
  };

  const openEdit = (id: string) => {
    setEditingId(id);
    setDialogOpen(true);
  };

  // date navigation
  const [selectedDate, setSelectedDate] = useState(toDateStr(new Date()));
  const today = toDateStr(new Date());
  const isToday = selectedDate === today;

  const navigateDate = (dir: -1 | 1) => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    setSelectedDate(toDateStr(new Date(y, m - 1, d + dir)));
  };

  const dateLogMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const log of logs) {
      if (log.scheduledDate === selectedDate) map.set(log.medicineId, true);
    }
    return map;
  }, [logs, selectedDate]);

  const takenCount = medicines.filter((m) => dateLogMap.get(m.id)).length;

  const streakData = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = toDateStr(new Date(Date.now() - (6 - i) * 86400000));
      const total = medicines.length;
      const taken = logs.filter((l) => l.scheduledDate === d).length;
      return { date: d, taken, total };
    });
  }, [medicines, logs]);

  const handleToggle = (medicine: Medicine) => {
    if (!userEmail) return;
    const taken = dateLogMap.get(medicine.id);
    if (taken) {
      dispatch(
        unLogMedicine({
          medicineId: medicine.id,
          scheduledDate: selectedDate,
          userEmail,
        }),
      );
    } else {
      dispatch(
        logMedicine({
          id: `${medicine.id}-${selectedDate}`,
          userEmail,
          medicineId: medicine.id,
          takenAt: Date.now(),
          scheduledDate: selectedDate,
        }),
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Pill className="size-4 text-muted-foreground" />
          <span className="text-sm font-medium text-muted-foreground">
            {medicines.length} medicine{medicines.length !== 1 ? "s" : ""} set
            up
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 h-8 text-xs"
          onClick={openAdd}
        >
          <Plus className="size-3.5" />
          Add
        </Button>
      </div>

      {/* 7-day streak strip */}
      {medicines.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-3 font-medium uppercase tracking-wide">
              7-day streak
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {streakData.map(({ date, taken, total }) => {
                const allTaken = total > 0 && taken === total;
                const someTaken = taken > 0 && taken < total;
                const isSelected = date === selectedDate;
                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => setSelectedDate(date)}
                    className="flex flex-col items-center gap-1"
                  >
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(date + "T12:00:00").toLocaleDateString(
                        "en-US",
                        { weekday: "narrow" },
                      )}
                    </span>
                    <div
                      className={cn(
                        "size-8 rounded-full flex items-center justify-center text-xs font-medium border transition-all",
                        allTaken
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : someTaken
                            ? "bg-amber-500/20 border-amber-500/40 text-amber-700 dark:text-amber-400"
                            : "bg-muted border-border text-muted-foreground",
                        isSelected && !allTaken && !someTaken
                          ? "border-primary ring-2 ring-primary/20"
                          : "",
                        isSelected && (allTaken || someTaken)
                          ? "ring-2 ring-offset-1 ring-primary/40"
                          : "",
                      )}
                    >
                      {allTaken ? (
                        <Check className="size-3.5" />
                      ) : total > 0 ? (
                        `${taken}/${total}`
                      ) : (
                        "—"
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Daily checklist */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigateDate(-1)}
                className="size-7 flex items-center justify-center rounded-md hover:bg-muted transition-colors"
              >
                <ChevronLeft className="size-4" />
              </button>
              <CardTitle className="text-base font-medium">
                {formatDateLabel(selectedDate)}
              </CardTitle>
              <button
                type="button"
                onClick={() => navigateDate(1)}
                disabled={isToday}
                className="size-7 flex items-center justify-center rounded-md hover:bg-muted transition-colors disabled:opacity-30 disabled:pointer-events-none"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
            {medicines.length > 0 && (
              <Badge
                variant="secondary"
                className={cn(
                  "text-xs",
                  takenCount === medicines.length &&
                    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                )}
              >
                {takenCount}/{medicines.length} taken
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {medicines.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <div className="size-12 rounded-full bg-muted flex items-center justify-center">
                <Pill className="size-6 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">No medicines set up yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Add your medicines once and track them daily
                </p>
              </div>
              <Button size="sm" className="gap-1.5 mt-1" onClick={openAdd}>
                <Plus className="size-3.5" />
                Add Medicine
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {medicines.map((medicine) => {
                const taken = dateLogMap.get(medicine.id) ?? false;
                return (
                  <div
                    key={medicine.id}
                    className={cn(
                      "flex items-center gap-4 px-5 py-4 transition-colors",
                      taken ? "bg-emerald-500/5" : "hover:bg-muted/30",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggle(medicine)}
                      className={cn(
                        "size-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all",
                        taken
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : "border-border hover:border-emerald-500/60",
                      )}
                      aria-label={taken ? "Mark as not taken" : "Mark as taken"}
                    >
                      {taken && <Check className="size-3.5" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          "text-sm font-medium",
                          taken && "line-through text-muted-foreground",
                        )}
                      >
                        {medicine.name}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {medicine.dose} {medicine.unit} ·{" "}
                        {FREQUENCY_LABELS[medicine.frequency]}
                      </p>
                      {medicine.notes && (
                        <p className="text-xs text-muted-foreground/70 mt-0.5 italic">
                          {medicine.notes}
                        </p>
                      )}
                    </div>

                    {taken && (
                      <Badge
                        variant="secondary"
                        className="text-xs bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 shrink-0"
                      >
                        Taken
                      </Badge>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-foreground"
                        onClick={() => openEdit(medicine.id)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-destructive"
                        onClick={() => dispatch(deleteMedicine(medicine.id))}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <MedicineDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        medicineId={editingId}
      />
    </div>
  );
}
