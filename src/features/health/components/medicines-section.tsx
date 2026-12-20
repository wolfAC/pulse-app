"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FREQUENCY_LABELS } from "@/features/health/constants";
import type { Medicine, MedicinesSectionProps } from "@/features/health/types";
import { getDateLogMap, getStreakData } from "@/features/health/utils";
import { useHealth } from "@/features/health/hooks/queries";
import { cn, capitalizeFirst } from "@/lib/utils";
import { useDeleteMedicine, useLogMedicine, useUnlogMedicine } from "@/features/health/hooks/mutations";
import { DateFilter } from "@/components/ui/date-filter";
import { SegmentRing } from "@/components/ui/ring";
import { Check, Clock, Pill, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/hooks/use-toast";

interface MedicineCardProps {
  medicine: Medicine;
  taken: boolean;
  /** The selected day is today. */
  isToday: boolean;
  /** Weekly medicines are only due on the weekday they were set up. */
  dueOnDate: boolean;
  onToggle: (medicine: Medicine) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

const DOSES_PER_DAY: Record<Medicine["frequency"], number> = {
  daily: 1,
  twice_daily: 2,
  weekly: 1,
};

function MedicineCard({
  medicine,
  taken,
  isToday,
  dueOnDate,
  onToggle,
  onEdit,
  onDelete,
}: MedicineCardProps) {
  const title = `${capitalizeFirst(medicine.name)} · ${medicine.dose} ${medicine.unit}`;
  const segments = DOSES_PER_DAY[medicine.frequency];
  // Intake is logged once per medicine per day, so a taken day fills every dose.
  const filled = taken ? segments : 0;
  const schedule = FREQUENCY_LABELS[medicine.frequency as keyof typeof FREQUENCY_LABELS];
  const dosesLabel = `${filled} of ${segments} ${segments === 1 ? "dose" : "doses"}`;

  return (
    <Card data-glass="off" className="card-tint rounded-3xl" data-cy="medicine-card">
      <CardContent className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="min-w-0 text-base font-medium tracking-tight">
            <button
              type="button"
              onClick={() => onEdit(medicine.id)}
              aria-label={`Edit ${medicine.name}`}
              className="pressable flex min-h-11 min-w-0 items-center gap-2 rounded-lg text-left"
            >
              <Pill className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate">{title}</span>
            </button>
          </h3>
          <div className="flex shrink-0 items-center gap-1">
            {taken ? (
              <Badge variant="success">
                <Check aria-hidden="true" />
                {isToday ? "All taken today" : "All taken"}
              </Badge>
            ) : dueOnDate ? (
              <Badge variant="warning">
                <Clock aria-hidden="true" />
                {isToday ? "Dose due" : "Not taken"}
              </Badge>
            ) : (
              <Badge variant="neutral">Not due today</Badge>
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`Delete ${medicine.name}`}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete medicine?</AlertDialogTitle>
                  <AlertDialogDescription>
                    &quot;{medicine.name}&quot; will be permanently removed from your medicine list.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="flex-row justify-end">
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => onDelete(medicine.id)}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <SegmentRing
            segments={segments}
            filled={filled}
            size={100}
            strokeWidth={11}
            label={`${dosesLabel} taken${isToday ? " today" : ""}`}
          >
            <b className="text-xl font-medium tabular-nums">{filled} of {segments}</b>
            <span className="text-xs text-muted-foreground">{segments === 1 ? "dose" : "doses"}</span>
          </SegmentRing>
          <div className="min-w-36 flex-1 space-y-1">
            <span className="text-xs text-muted-foreground">Schedule</span>
            <div className="text-xl font-medium tracking-tight">{schedule}</div>
            {medicine.notes && (
              <span className="block text-xs text-muted-foreground">{capitalizeFirst(medicine.notes)}</span>
            )}
          </div>
          <Button
            type="button"
            variant={taken ? "outline" : "default"}
            className="ml-auto"
            aria-pressed={taken}
            data-cy="medicine-toggle"
            onClick={() => onToggle(medicine)}
          >
            <Check aria-hidden="true" />
            {taken ? "Taken · undo" : "Mark taken"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function MedicinesSection({ userEmail, isLoading }: MedicinesSectionProps) {
  const router = useRouter();
  const { medicines, medicineLogs } = useHealth({
    userEmail: userEmail ?? undefined,
  });
  // With no medicines at all there is nothing to filter or summarise.
  const hasData = medicines.length > 0;
  const logMedicine = useLogMedicine();
  const unlogMedicine = useUnlogMedicine();
  const deleteMedicine = useDeleteMedicine();

  const [todayStr] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [selectedDate, setSelectedDate] = useState(todayStr);
  // ── Derived data ─────────────────────────────────────────────────────────────
  const dateLogMap = useMemo(
    () => getDateLogMap(medicineLogs, selectedDate),
    [medicineLogs, selectedDate],
  );

  const takenCount = medicines.filter((m) => dateLogMap.get(m.id)).length;
  const missedCount = medicines.length - takenCount;

  const streakData = useMemo(
    () => getStreakData(medicines.length, medicineLogs),
    [medicines.length, medicineLogs],
  );

  const handleToggle = async (medicine: Medicine) => {
    if (!userEmail) return;
    const taken = dateLogMap.get(medicine.id);
    try {
      if (taken) {
        await unlogMedicine.mutateAsync({ userEmail, medicineId: medicine.id, date: selectedDate });
        toast({ title: "Marked as not taken", description: `${medicine.name} was unmarked for this date.` });
      } else {
        await logMedicine.mutateAsync({
          userEmail,
          medicineId: medicine.id,
          takenAt: Date.now(),
          scheduledDate: selectedDate,
        });
        toast({ title: "Marked as taken", description: `${medicine.name} was logged for this date.` });
      }
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to update intake", description: error instanceof Error ? error.message : "Could not update the medicine intake. Please try again." });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMedicine.mutateAsync(id);
      toast({ title: "Medicine deleted", description: "The medicine has been removed from your list." });
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to delete medicine", description: error instanceof Error ? error.message : "Could not delete the medicine. Please try again." });
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Fixed header */}
      {hasData && (
      <div className="shrink-0 space-y-4">
        {/* Filter */}
        <DateFilter value={selectedDate} onChange={setSelectedDate} variant="full" dataCy="medicines-date-filter" fitContent />
      </div>
      )}

      {/* Scrollable medicine cards */}
      <div className={cn("flex-1 overflow-y-auto no-scrollbar", hasData && "mt-4")}>
        {hasData && (
        <div className="space-y-4 pb-4">
        {/* Summary strip */}
        {hasData && (
        <Card className="overflow-hidden" data-cy="summary-strip">
          <CardContent className="p-0">
            <div className="grid grid-cols-3">
              {[
                {
                  icon: Pill,
                  label: "Set Up",
                  value: String(medicines.length),
                  iconColor: "text-chart-4",
                },
                {
                  icon: Check,
                  label: "Taken",
                  value: String(takenCount),
                  iconColor: "text-success",
                },
                {
                  icon: X,
                  label: "Missed",
                  value: String(missedCount),
                  iconColor: missedCount > 0 ? "text-destructive" : "text-success",
                },
              ].map(({ icon: Icon, label, value, iconColor }, index) => (
                <div
                  key={label}
                  className="relative flex flex-col items-center justify-center gap-1 py-3.5 text-center"
                >
                  {index > 0 && (
                    <span
                      aria-hidden
                      className="absolute inset-y-[22%] left-0 w-px bg-border"
                    />
                  )}
                  <div className="flex items-baseline justify-center gap-1.5">
                    <Icon className={cn("size-3.5", iconColor)} aria-hidden="true" />
                    <span className="text-lg font-semibold tracking-tight tabular-nums leading-none">
                      {value}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        )}

        {/* 7-day streak strip */}
        {medicines.length > 0 && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[0.9375rem] font-semibold tracking-tight">
                  7-day streak
                </p>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Pill className="size-3" aria-hidden="true" />
                  <span className="text-[11px] font-medium tabular-nums">
                    {medicines.length} medicine{medicines.length !== 1 ? "s" : ""} set up
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {streakData.map(({ date, taken, total }) => {
                  const allTaken = total > 0 && taken === total;
                  const someTaken = taken > 0 && taken < total;
                  const isSelected = date === selectedDate;
                  const fullDate = new Date(date + "T12:00:00").toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  });
                  const statusLabel =
                    total > 0
                      ? `${taken} of ${total} medicines taken`
                      : "no medicines scheduled";
                  return (
                    <button
                      key={date}
                      type="button"
                      onClick={() => setSelectedDate(date)}
                      className="pressable flex min-h-11 flex-col items-center gap-1 rounded-xl py-0.5"
                      aria-pressed={isSelected}
                      aria-label={`${fullDate}: ${statusLabel}`}
                    >
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(date + "T12:00:00").toLocaleDateString("en-US", {
                          weekday: "narrow",
                        })}
                      </span>
                      <div
                        className={cn(
                          "size-8 rounded-full flex items-center justify-center text-[11px] font-medium tabular-nums border transition-colors duration-150 ease-ios",
                          allTaken
                            ? "bg-success border-success text-success-foreground"
                            : someTaken
                              ? "bg-warning/12 border-warning/40 text-warning"
                              : "bg-foreground/4 border-border text-muted-foreground",
                          isSelected && !allTaken && !someTaken
                            ? "border-primary ring-2 ring-primary/20"
                            : "",
                          isSelected && (allTaken || someTaken)
                            ? "ring-2 ring-offset-2 ring-offset-card ring-primary/50"
                            : "",
                        )}
                      >
                        {allTaken ? (
                          <Check className="size-3.5" aria-hidden="true" />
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
        </div>
        )}
        {medicines.length === 0 ? (
          <EmptyState
            icon={Pill}
            title="No medicines set up yet"
            isLoading={isLoading}
            centered
            description="Use the add entry button to set up your medications and track your intake."
            action={{
              label: "Add Medicine",
              onClick: () => router.push("/health/medicine/add"),
            }}
          />
        ) : (
          <div className="space-y-2">
            {medicines.map((medicine) => (
              <MedicineCard
                key={medicine.id}
                medicine={medicine}
                taken={dateLogMap.get(medicine.id) ?? false}
                isToday={selectedDate === todayStr}
                dueOnDate={
                  medicine.frequency !== "weekly" ||
                  new Date(`${selectedDate}T12:00:00`).getDay() === new Date(medicine.createdAt).getDay()
                }
                onToggle={handleToggle}
                onEdit={(id) => router.push(`/health/medicine/edit/${id}`)}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
