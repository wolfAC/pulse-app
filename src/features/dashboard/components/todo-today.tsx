"use client";

import { CalendarDays, CalendarPlus, Check, Pill, Plus, Repeat2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Block, Row, Tick } from "@/components/ui/plate-parts";
import { useEvents } from "@/features/events/hooks/queries";
import { formatClock } from "@/features/events/lib/event-utils";
import { useCheckInHabit } from "@/features/habits/hooks/mutations";
import { useHabits, useTodayCheckIns } from "@/features/habits/hooks/queries";
import { isDueOn } from "@/features/habits/utils/due";
import { useLogMedicine } from "@/features/health/hooks/mutations";
import { useHealth } from "@/features/health/hooks/queries";
import { useAreaOn } from "@/features/navigation/hooks/use-area-on";
import { toast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { capitalizeFirst } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Today's events, the medicines not yet taken and the habits not yet ticked. */
export function TodoToday() {
  const email = useCurrentEmail();
  const router = useRouter();
  const isOn = useAreaOn();
  const { events: allEvents, isLoading: eventsLoading } = useEvents({ userEmail: email });
  const { medicines: allMedicines, medicineLogs, isLoading: healthLoading } = useHealth({ userEmail: email });
  const { habits: allHabits, isLoading: habitsLoading } = useHabits(email);
  // Only of areas that are switched on.
  const events = isOn("events") ? allEvents : [];
  const medicines = isOn("health") ? allMedicines : [];
  const habits = isOn("habits") ? allHabits : [];
  const { checkInIds, isLoading: checkInsLoading } = useTodayCheckIns();
  const checkIn = useCheckInHabit();
  const logMedicine = useLogMedicine();
  const [pending, setPending] = useState<string | null>(null);

  const today = dayKey(new Date());
  const todaysEvents = events
    .filter((e) => dayKey(new Date(e.startDate)) <= today && today <= dayKey(new Date(e.endDate || e.startDate)))
    .sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
  const taken = new Set(medicineLogs.filter((l) => dayKey(new Date(l.takenAt)) === today).map((l) => l.medicineId));
  const toTake = medicines.filter((m) => !taken.has(m.id));
  const toDo = habits.filter((h) => !h.isArchived && !checkInIds.has(h.id) && isDueOn(h, new Date()));

  const run = async (id: string, work: () => Promise<unknown>, done: { title: string; description: string }, failed: string) => {
    setPending(id);
    try {
      await work();
      toast(done);
    } catch (error) {
      toast({ variant: "destructive", title: failed, description: error instanceof Error ? error.message : "Please try again." });
    } finally {
      setPending(null);
    }
  };

  const loading = eventsLoading || healthLoading || habitsLoading || checkInsLoading;
  const finished = medicines.filter((m) => taken.has(m.id)).length + habits.filter((h) => !h.isArchived && checkInIds.has(h.id)).length;
  const empty = !todaysEvents.length && !toTake.length && !toDo.length;

  return (
    <Block title="Still to do today" lifted data-cy="home-todo">
      {todaysEvents.map((e) => (
        <Row key={e.id} icon={CalendarDays} title={e.title} sub="Event" value={e.startTime ? formatClock(e.startTime) : undefined} onOpen={() => router.push("/events")} />
      ))}
      {toTake.map((m) => (
        <Row
          key={m.id}
          icon={Pill}
          title={m.name}
          sub="Medicine"
          end={
            <Tick
              checked={false}
              disabled={pending === m.id}
              aria-label={`${m.name}, taken today`}
              onClick={() =>
                run(m.id, () => logMedicine.mutateAsync({ userEmail: email, medicineId: m.id, takenAt: Date.now(), scheduledDate: today }),
                  { title: "Marked as taken", description: `${m.name} was logged for today.` }, "Failed to update intake")
              }
            />
          }
        />
      ))}
      {toDo.map((h) => (
        <Row
          key={h.id}
          icon={Repeat2}
          title={capitalizeFirst(h.name)}
          sub={h.streak > 0 ? `${h.streak} ${h.streak === 1 ? "day" : "days"} in a row` : "Not started yet"}
          onOpen={() => router.push("/habits")}
          end={
            <Tick
              checked={false}
              disabled={pending === h.id}
              aria-label={`${capitalizeFirst(h.name)}, done today`}
              onClick={() =>
                run(h.id, () => checkIn.mutateAsync({ habitId: h.id, date: new Date().setHours(0, 0, 0, 0) }),
                  { title: "Checked in", description: "Nice work, your habit is marked done for today." }, "Check-in failed")
              }
            />
          }
        />
      ))}
      {!loading && empty && (finished > 0 ? (
        <Row icon={Check} title="All done" sub={`${finished} ${finished === 1 ? "thing" : "things"} ticked off today`} data-cy="home-todo-done" />
      ) : (
        <Row
          icon={CalendarPlus}
          title="Your day is free"
          sub="Tap to plan something"
          onOpen={() => router.push("/events/add")}
          end={<Plus aria-hidden="true" className="size-5.5" />}
          data-cy="home-todo-free"
        />
      ))}
    </Block>
  );
}
