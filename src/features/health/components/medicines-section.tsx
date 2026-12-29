"use client";

import { Pill } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { DateFilter } from "@/components/ui/date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { Block, Row, Tick, WeekGrid } from "@/components/ui/plate-parts";
import { FREQUENCY_LABELS } from "@/features/health/constants";
import { useLogMedicine, useUnlogMedicine } from "@/features/health/hooks/mutations";
import { useHealth } from "@/features/health/hooks/queries";
import type { Medicine } from "@/features/health/types";
import { formatDateLabel, getDateLogMap, toDateStr } from "@/features/health/utils";
import { toast } from "@/hooks/use-toast";
import { capitalizeFirst } from "@/lib/utils";

/** Every medicine with its tick for one day (today when none is given). */
export function MedicineRows({ userEmail, date = toDateStr(new Date()) }: { userEmail?: string; date?: string }) {
  const router = useRouter();
  const { medicines, medicineLogs } = useHealth({ userEmail });
  const logMedicine = useLogMedicine();
  const unlogMedicine = useUnlogMedicine();
  const taken = getDateLogMap(medicineLogs, date);
  const weekday = new Date(`${date}T12:00:00`).getDay();

  const toggle = async (medicine: Medicine) => {
    if (!userEmail) return;
    try {
      if (taken.get(medicine.id)) {
        await unlogMedicine.mutateAsync({ userEmail, medicineId: medicine.id, date });
        toast({ title: "Marked as not taken", description: `${medicine.name} was unmarked for this date.` });
      } else {
        await logMedicine.mutateAsync({ userEmail, medicineId: medicine.id, takenAt: Date.now(), scheduledDate: date });
        toast({ title: "Marked as taken", description: `${medicine.name} was logged for this date.` });
      }
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to update intake", description: error instanceof Error ? error.message : "Could not update the medicine intake. Please try again." });
    }
  };

  return medicines.map((m) => {
    const done = taken.get(m.id) ?? false;
    // Weekly medicines are only due on the weekday they were set up.
    const due = m.frequency !== "weekly" || weekday === new Date(m.createdAt).getDay();
    return (
      <Row
        key={m.id}
        data-cy="medicine-card"
        icon={Pill}
        title={capitalizeFirst(m.name)}
        sub={[m.notes && capitalizeFirst(m.notes), m.frequency !== "daily" && FREQUENCY_LABELS[m.frequency], !due && "Not due"].filter(Boolean).join(", ") || undefined}
        value={`${m.dose} ${m.unit}`}
        done={done}
        onOpen={() => router.push(`/health/medicine/edit/${m.id}`)}
        openLabel={`Edit ${m.name}`}
        end={<Tick checked={done} aria-label={`${m.name} taken`} data-cy="medicine-toggle" onClick={() => toggle(m)} />}
      />
    );
  });
}

export function MedicinesSection({ userEmail }: { userEmail?: string }) {
  const router = useRouter();
  const { medicines, medicineLogs } = useHealth({ userEmail });
  const [date, setDate] = useState(() => toDateStr(new Date()));

  if (!medicines.length) {
    return (
      <div className="[column-span:all]">
        <EmptyState
          icon={Pill}
          title="No medicines set up yet"
          description="Add your medicines to track your intake."
          action={{ label: "Add medicine", onClick: () => router.push("/health/medicine/add") }}
        />
      </div>
    );
  }

  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - (6 - i));
    return { key: toDateStr(day), label: day.toLocaleDateString("en-US", { weekday: "short" }) };
  });

  return (
    <>
      <Block
        title={formatDateLabel(date)}
        action={<div className="w-56"><DateFilter value={date} onChange={setDate} variant="full" dataCy="medicines-date-filter" fitContent /></div>}
      >
        <MedicineRows userEmail={userEmail} date={date} />
      </Block>
      <Block title="Last 7 days" className="lg:break-before-column">
        <WeekGrid
          days={week.map((d) => d.label)}
          rows={medicines.map((m) => ({
            id: m.id,
            name: capitalizeFirst(m.name),
            done: week.map((d) => medicineLogs.some((l) => l.medicineId === m.id && l.scheduledDate === d.key)),
          }))}
        />
      </Block>
    </>
  );
}
