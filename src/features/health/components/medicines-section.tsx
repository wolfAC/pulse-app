"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { FREQUENCY_LABELS } from "@/features/health/constants";
import type { Medicine, MedicinesSectionProps } from "@/features/health/types";
import {
  formatDateLabel,
  getDateLogMap,
  getStreakData,
  shiftDate,
  toDateStr,
} from "@/features/health/utils";
import { useHealth } from "@/features/health/hooks/useHealth";
import { cn } from "@/lib/utils";
import { healthRepo } from "@/repositories/healthRepo";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Pill,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

interface MedicineCardProps {
  medicine: Medicine;
  taken: boolean;
  onToggle: (medicine: Medicine) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

function MedicineCard({
  medicine,
  taken,
  onToggle,
  onEdit,
  onDelete,
}: MedicineCardProps) {
  return (
    <Card
      className={cn(
        "transition-colors",
        taken
          ? "border-emerald-500/30 bg-emerald-500/5"
          : "hover:border-primary/30",
      )}
    >
      <CardContent className="flex items-center gap-3 p-3">
        <button
          type="button"
          onClick={() => onToggle(medicine)}
          className={cn(
            "size-8 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all",
            taken
              ? "bg-emerald-500 border-emerald-500 text-white"
              : "border-border hover:border-emerald-500/60",
          )}
          aria-label={taken ? "Mark as not taken" : "Mark as taken"}
        >
          {taken && <Check className="size-4" />}
        </button>

        <div className="flex-1 min-w-0">
          <p className={cn("text-sm font-medium", taken && "opacity-50")}>
            {medicine.name}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {medicine.dose} {medicine.unit} ·{" "}
            {FREQUENCY_LABELS[medicine.frequency as keyof typeof FREQUENCY_LABELS]}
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
            onClick={() => onEdit(medicine.id)}
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:text-destructive"
            onClick={async () => {
              if (!medicine.id) return;
              await healthRepo.deleteMedicine(medicine.id);
            }}
          >
            <Trash2 className="size-3.5" />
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

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();

  const openEdit = (id: string) => {
    setEditingId(id);
    setDialogOpen(true);
  };

  const [selectedDate, setSelectedDate] = useState(toDateStr(new Date()));
  const today = toDateStr(new Date());
  const isToday = selectedDate === today;

  const navigateDate = (dir: -1 | 1) => {
    setSelectedDate(shiftDate(selectedDate, dir));
  };

  const dateLogMap = useMemo(
    () => getDateLogMap(medicineLogs, selectedDate),
    [medicineLogs, selectedDate],
  );

  const takenCount = medicines.filter((m) => dateLogMap.get(m.id)).length;

  const streakData = useMemo(
    () => getStreakData(medicines.length, medicineLogs),
    [medicines.length, medicineLogs],
  );

  const handleToggle = async (medicine: Medicine) => {
    if (!userEmail) return;
    const taken = dateLogMap.get(medicine.id);
    if (taken) {
      await healthRepo.unlogMedicine(userEmail, medicine.id, selectedDate);
    } else {
      await healthRepo.logMedicine({
        userEmail,
        medicineId: medicine.id,
        takenAt: Date.now(),
        scheduledDate: selectedDate,
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* 7-day streak strip */}
      {medicines.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                7-day streak
              </p>
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Pill className="size-3" />
                <span className="text-[10px] font-medium">
                  {medicines.length} medicine{medicines.length !== 1 ? "s" : ""} set up
                </span>
              </div>
            </div>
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
                      {new Date(date + "T12:00:00").toLocaleDateString("en-US", {
                        weekday: "narrow",
                      })}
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

      {/* Date navigator */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={() => navigateDate(-1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="text-sm font-medium px-1">
            {formatDateLabel(selectedDate)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            disabled={isToday}
            onClick={() => navigateDate(1)}
          >
            <ChevronRight className="size-4" />
          </Button>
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

      {/* Medicine cards */}
      {medicines.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="No medicines set up yet"
          isLoading={isLoading}
          description="Use the add entry button to set up your medications and track your intake."
          action={{
            label: "Add Medicine",
            onClick: () => router.push("/health/add"),
          }}
        />
      ) : (
        <div className="space-y-2">
          {medicines.map((medicine) => (
            <MedicineCard
              key={medicine.id}
              medicine={medicine}
              taken={dateLogMap.get(medicine.id) ?? false}
              onToggle={handleToggle}
              onEdit={openEdit}
              onDelete={async (id) => await healthRepo.deleteMedicine(id)}
            />
          ))}
        </div>
      )}

      <HealthDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        medicineId={editingId}
      />
    </div>
  );
}
