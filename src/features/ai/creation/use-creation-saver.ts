"use client";

import { toLocalDateKey } from "@/utils/date-key";
import { useCallback } from "react";

import { useCreateEvent } from "@/features/events/hooks/mutations";
import { useCreateBudget } from "@/features/finance/hooks/mutations";
import { useCreateGoal, useCreateSavingsGoal } from "@/features/goals/hooks/mutations";
import { useAddHabit } from "@/features/habits/hooks/mutations";
import { metricTypes } from "@/features/health/constants";
import { useCreateHealthEntry, useCreateMedicine, useCreateWorkout } from "@/features/health/hooks/mutations";
import { toast } from "@/hooks/use-toast";
import { generateId } from "@/lib/utils";

import { actionByName } from "./registry";
import type { Args } from "./types";

type Context = "work" | "personal";

/** A day as the trackers' own forms store it (UTC midnight), so it reads back as the same day. */
const dayStamp = (iso: string) => new Date(iso).getTime();
const num = (v: string | undefined, fallback = 0) => (v === undefined || v === "" ? fallback : Number(v));
const noteDuplicate = (isDuplicate: boolean, thing: string) =>
  isDuplicate && toast({ title: "Record updated", description: `A ${thing} like this already existed and was updated.` });

/**
 * Creates what a confirmed plan describes through the same mutations as each tracker's add form.
 * The assistant screen owns this feedback (a success toast, or a destructive one and a rethrow so the card stays open).
 */
export function useCreationSaver(email: string | null | undefined, defaultContext: Context) {
  const createGoal = useCreateGoal();
  const createSavings = useCreateSavingsGoal();
  const addHabit = useAddHabit();
  const createEvent = useCreateEvent();
  const createBudget = useCreateBudget();
  const createEntry = useCreateHealthEntry();
  const createWorkout = useCreateWorkout();
  const createMedicine = useCreateMedicine();

  return useCallback(
    async (action: string, args: Args, items: string[]) => {
      const spec = actionByName(action);
      if (!spec) throw new Error("This can't be created from chat.");
      if (!email) {
        const error = new Error("Sign in to save.");
        toast({ variant: "destructive", title: `Failed to add ${spec.noun}`, description: error.message });
        throw error;
      }
      try {
        switch (action) {
          case "create_goal":
            await createGoal.mutateAsync({
              userEmail: email,
              title: args.title ?? "",
              description: "",
              priority: (args.priority as "low" | "medium" | "high" | undefined) ?? "medium",
              status: "active",
              dueDate: args.dueDate ?? "",
              milestones: items.map((title) => ({ id: generateId(), title, completed: false })),
              tasks: [],
              progress: 0,
              context: (args.context as Context | undefined) ?? defaultContext,
            });
            toast({ title: "Goal added", description: "Your goal has been created successfully." });
            break;
          case "create_savings_goal": {
            const { isDuplicate } = await createSavings.mutateAsync({
              userEmail: email,
              title: args.title ?? "",
              targetAmount: num(args.targetAmount),
              currentAmount: num(args.currentAmount),
              deadline: args.deadline || undefined,
            });
            if (!noteDuplicate(isDuplicate, "savings goal")) toast({ title: "Savings goal added", description: "Your savings goal has been saved." });
            break;
          }
          case "create_habit": {
            const weekly = args.frequency === "weekly";
            await addHabit.mutateAsync({
              userEmail: email,
              name: args.name ?? "",
              frequency: weekly ? "weekly" : "daily",
              targetPerWeek: weekly ? num(args.targetPerWeek, 3) : undefined,
              reminderTime: args.reminderTime || undefined,
              startDate: Date.now(),
              isArchived: false,
              context: (args.context as Context | undefined) ?? defaultContext,
            } as Parameters<typeof addHabit.mutateAsync>[0]);
            toast({ title: "Habit Created", description: "Your new habit has been added successfully." });
            break;
          }
          case "create_event": {
            const { isDuplicate } = await createEvent.mutateAsync({
              userEmail: email,
              title: args.title ?? "",
              description: "",
              category: (args.category as "personal" | "career" | "finance" | "health" | "productivity" | undefined) ?? "personal",
              startDate: args.startDate ?? toLocalDateKey(Date.now()),
              tags: [],
              impactLevel: num(args.impactLevel, 3) as 1 | 2 | 3 | 4 | 5,
            } as Parameters<typeof createEvent.mutateAsync>[0]);
            if (!noteDuplicate(isDuplicate, "event")) toast({ title: "Event added", description: "Your event has been added to the timeline." });
            break;
          }
          case "create_budget":
            await createBudget.mutateAsync({
              userEmail: email,
              category: args.category ?? "",
              limit: num(args.limit),
              month: args.month ?? "",
              context: defaultContext,
            } as Parameters<typeof createBudget.mutateAsync>[0]);
            toast({ title: "Budget added", description: "Your budget has been saved." });
            break;
          case "log_health": {
            const config = metricTypes.find((m) => m.type === args.metricType);
            const { isDuplicate } = await createEntry.mutateAsync({
              userEmail: email,
              type: args.metricType,
              value: num(args.value),
              unit: config?.unit,
              createdAt: dayStamp(args.date ?? toLocalDateKey(Date.now())),
            } as Parameters<typeof createEntry.mutateAsync>[0]);
            if (!noteDuplicate(isDuplicate, "reading")) toast({ title: "Vital logged", description: "Your vital reading has been saved." });
            break;
          }
          case "log_workout": {
            const { isDuplicate } = await createWorkout.mutateAsync({
              userEmail: email,
              type: args.type,
              name: args.name ?? "",
              duration: Math.round(num(args.duration)),
              caloriesBurned: Math.round(num(args.caloriesBurned)),
              distance: args.distance ? num(args.distance) : undefined,
              createdAt: dayStamp(args.date ?? toLocalDateKey(Date.now())),
            } as Parameters<typeof createWorkout.mutateAsync>[0]);
            if (!noteDuplicate(isDuplicate, "workout")) toast({ title: "Workout logged", description: "Your workout has been saved." });
            break;
          }
          case "add_medicine":
            await createMedicine.mutateAsync({
              userEmail: email,
              name: args.name ?? "",
              dose: args.dose ?? "",
              unit: args.unit ?? "",
              frequency: (args.frequency as "daily" | "twice_daily" | "weekly" | undefined) ?? "daily",
              notes: args.notes?.trim() || undefined,
            } as Parameters<typeof createMedicine.mutateAsync>[0]);
            toast({ title: "Medicine added", description: "Your medicine has been added to your list." });
            break;
          default:
            throw new Error("This can't be created from chat yet.");
        }
      } catch (error) {
        toast({
          variant: "destructive",
          title: `Failed to add ${spec.noun}`,
          description: error instanceof Error ? error.message : `Something went wrong while saving your ${spec.noun}.`,
        });
        throw error;
      }
    },
    [addHabit, createBudget, createEntry, createEvent, createGoal, createMedicine, createSavings, createWorkout, defaultContext, email],
  );
}
