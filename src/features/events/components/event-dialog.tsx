import { toLocalDateKey } from "@/utils/date-key";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { BigInput, FormCard } from "@/components/ui/form-card";
import React from "react";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { DateFilter } from "@/components/ui/date-filter";
import { Input } from "@/components/ui/input";
import { TimeFilter } from "@/components/ui/time-filter";
import { Check, Plus, X } from "lucide-react";
import { TagInput } from "@/components/ui/tag-input";
import { Label } from "@/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import {
  eventSchema,
  type Event as EventSchemaType,
} from "@/lib/validation/schemas/event.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { EVENT_CATEGORIES, IMPACT_LEVELS } from "../constants";
import { formatClock } from "../lib/event-utils";
import { DEFAULT_START_TIME, REMINDER_PRESETS, reminderLabel } from "../lib/reminders";
import { Event } from "../types";
import { EVENT_CATEGORY_ICONS } from "./event-row";

interface EventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: Event;
  onSave: (event: Partial<Event>) => Promise<void>;
  onDelete?: (event: Event) => void;
}

function EventDialogInner({
  open,
  onOpenChange,
  event,
  onSave,
  onDelete,
}: EventDialogProps) {
  const currentEmail = useCurrentEmail();

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors, isValid, isSubmitting },
  } = useForm<EventSchemaType>({
    resolver: zodResolver(eventSchema),
    defaultValues: event
      ? {
          title: event.title,
          description: event.description ?? "",
          category: event.category ?? "personal",
          startDate: event.startDate,
          endDate: event.endDate ?? "",
          startTime: event.startTime ?? "",
          reminders: event.reminders ?? [],
          impactLevel: event.impactLevel ?? 3,
          tags: event.tags ?? [],
        }
      : {
          title: "",
          description: "",
          category: "personal",
          startDate: toLocalDateKey(Date.now()),
          endDate: "",
          startTime: "",
          reminders: [],
          impactLevel: 3,
          tags: [],
        },
    mode: "onChange",
  });

  const {
    fields: reminderFields,
    append: addReminder,
    remove: removeReminder,
  } = useFieldArray({ control, name: "reminders" });
  const reminders = watch("reminders") ?? [];
  const usedOffsets = new Set(reminders.map((r) => r.offsetMin));
  // Next lead time not already used, so "Add reminder" always adds something valid.
  const nextPreset = REMINDER_PRESETS.find((p) => !usedOffsets.has(p.value));

  const onSubmit = async (data: EventSchemaType) => {
    if (!currentEmail) return;

    // No hard duplicate block here: eventsRepo.createEvent() upserts on
    // title+date and reports isDuplicate, which the add page's handleSave
    // uses to show a "Record Updated" toast — mirrors the health vitals flow.
    const sanitizedTags = (data.tags ?? [])
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);

    // Await onSave so isSubmitting (and the "Saving..." button state) stays
    // true for the full duration of the save, matching health-dialog's flow.
    const cleanReminders = (data.reminders ?? []).map((r) => ({
      offsetMin: r.offsetMin,
      ...(r.note?.trim() ? { note: r.note.trim() } : {}),
    }));
    await onSave({
      ...data,
      tags: sanitizedTags,
      startTime: data.startTime || undefined,
      reminders: cleanReminders,
    });
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage plates="navy-pale">
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>{event ? "Change this event" : "What is happening?"}</DialogTitle>
          <DialogDescription>
            {event ? "Update the details of this event." : "Add an event, its date and its reminders."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        <form id="event-dialog-form" onSubmit={handleSubmit(onSubmit)} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          <Controller
            control={control}
            name="title"
            render={({ field }) => (
              <>
                <BigInput
                  {...field}
                  value={(field.value as string) || ""}
                  id="title"
                  aria-label="Event title"
                  placeholder="Dentist"
                  data-cy="event-title-input"
                  aria-invalid={!!errors.title && !!field.value}
                  aria-describedby={errors.title && field.value ? "title-error" : undefined}
                />
                {errors.title && field.value && (
                  <p id="title-error" role="alert" className="pb-2 text-destructive">{errors.title.message}</p>
                )}
              </>
            )}
          />
          <FormCard title="Details">
            <div>
              <Label htmlFor="startDate">When</Label>
              <Controller
                    control={control}
                    name="startDate"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <DateFilter
                          id="startDate"
                          value={(field.value as string) ?? ""}
                          onChange={field.onChange}
                          variant="full"
                          dataCy="event-start-date-input"
                          ariaInvalid={!!errors.startDate && !!field.value}
                          ariaDescribedby={errors.startDate && field.value ? "startDate-error" : undefined}
                        />
                        {errors.startDate && field.value && (
                          <p id="startDate-error" role="alert" className="text-xs text-destructive">
                            {errors.startDate.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
            </div>
            <div>
              <Label htmlFor="startTime">Time</Label>
              <Controller
                  control={control}
                  name="startTime"
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <TimeFilter
                        value={(field.value as string) ?? ""}
                        onChange={field.onChange}
                        dataCy="event-start-time-input"
                      />
                      {errors.startTime && (field.value as string) && (
                        <p id="startTime-error" role="alert" className="text-xs text-destructive">
                          {errors.startTime.message}
                        </p>
                      )}
                    </div>
                  )}
                />
            </div>
            <div>
              <Label htmlFor="endDate">Ends</Label>
              <Controller
                    control={control}
                    name="endDate"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <DateFilter
                          id="endDate"
                          value={(field.value as string) ?? ""}
                          onChange={field.onChange}
                          variant="full"
                          dataCy="event-end-date-input"
                          ariaInvalid={!!errors.endDate && !!field.value}
                          ariaDescribedby={errors.endDate && field.value ? "endDate-error" : undefined}
                        />
                        {errors.endDate && field.value && (
                          <p id="endDate-error" role="alert" className="text-xs text-destructive">
                            {errors.endDate.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
            </div>
            <div>
              <Label htmlFor="category">Category</Label>
              <Controller
                    control={control}
                    name="category"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <OptionPicker
                          id="category"
                          dataCy="event-category-select"
                          className="justify-end! border-0! bg-transparent! px-0! shadow-none! *:[span]:flex-none"
                          value={field.value as string}
                          onChange={field.onChange}
                          options={CATEGORY_OPTIONS}
                          groups={["Category"]}
                          title="Category"
                          description="What kind of event is this?"
                          searchPlaceholder="Search categories…"
                        />
                        {errors.category && field.value && (
                          <p id="category-error" role="alert" className="text-xs text-destructive">
                            {errors.category.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
            </div>
            <div>
              <Label htmlFor="impactLevel">Impact</Label>
              <Controller
                    control={control}
                    name="impactLevel"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <Select
                          onValueChange={(val) => field.onChange(parseInt(val))}
                          value={field.value?.toString()}
                        >
                          <SelectTrigger
                            id="impactLevel"
                            data-cy="event-impact-select"
                            aria-invalid={!!errors.impactLevel && !!field.value}
                            aria-describedby={errors.impactLevel && !!field.value ? "impactLevel-error" : undefined}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {IMPACT_LEVELS.map((lvl) => (
                              <SelectItem
                                key={lvl.value}
                                value={lvl.value.toString()}
                              >
                                {lvl.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.impactLevel && !!field.value && (
                          <p id="impactLevel-error" role="alert" className="text-xs text-destructive">
                            {errors.impactLevel.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
            </div>
            <div data-slot="plain" className="space-y-2 border-b border-border py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-muted-foreground">Remind me</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-cy="event-reminder-add"
                  disabled={!nextPreset || reminderFields.length >= 5}
                  onClick={() => nextPreset && addReminder({ offsetMin: nextPreset.value, note: "" })}
                >
                  <Plus aria-hidden="true" />
                  Add reminder
                </Button>
              </div>
              {reminderFields.length > 0 && !watch("startTime") && (
                <p className="text-[0.9375rem] text-muted-foreground">{`No time set, so reminders count from ${formatClock(DEFAULT_START_TIME)}.`}</p>
              )}
                {reminderFields.map((row, index) => (
                  <div key={row.id} className="flex items-start gap-2" data-cy="event-reminder-row">
                    <Controller
                      control={control}
                      name={`reminders.${index}.offsetMin`}
                      render={({ field }) => (
                        <Select
                          value={String(field.value)}
                          onValueChange={(v) => field.onChange(parseInt(v))}
                        >
                          <SelectTrigger
                            className="w-44 shrink-0"
                            aria-label={`Reminder ${index + 1} lead time`}
                            data-cy="event-reminder-offset"
                          >
                            <SelectValue>{reminderLabel(field.value)}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {REMINDER_PRESETS.filter(
                              (p) => p.value === field.value || !usedOffsets.has(p.value),
                            ).map((p) => (
                              <SelectItem key={p.value} value={String(p.value)}>
                                {p.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    <Controller
                      control={control}
                      name={`reminders.${index}.note`}
                      render={({ field }) => (
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          maxLength={200}
                          placeholder="Note for this reminder"
                          aria-label={`Reminder ${index + 1} note`}
                          data-cy="event-reminder-note"
                        />
                      )}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0"
                      aria-label={`Remove reminder ${index + 1}`}
                      data-cy="event-reminder-remove"
                      onClick={() => removeReminder(index)}
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                ))}
                {errors.reminders?.message && (
                  <p role="alert" className="text-xs text-destructive">
                    {errors.reminders.message}
                  </p>
                )}
                {errors.reminders?.root?.message && (
                  <p role="alert" className="text-xs text-destructive">
                    {errors.reminders.root.message}
                  </p>
                )}
            </div>
            <div data-slot="plain" className="space-y-2 border-b border-border py-3">
              <Label htmlFor="tags" className="text-base font-medium text-muted-foreground">Tags</Label>
              <Controller
                  control={control}
                  name="tags"
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <TagInput
                        id="tags"
                        dataCy="event-tags-input"
                        inputClass="bg-transparent px-0 text-left!"
                        value={Array.isArray(field.value) ? field.value : []}
                        onChange={field.onChange}
                        placeholder="Add a tag…"
                      />
                      {errors.tags && field.value?.length > 0 && (
                        <p id="tags-error" role="alert" className="text-xs text-destructive">
                          {errors.tags.message}
                        </p>
                      )}
                    </div>
                  )}
                />
            </div>
            <div>
              <Label htmlFor="description">Note</Label>
              <Controller
                  control={control}
                  name="description"
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <Textarea
                        {...field}
                        id="description"
                        value={field.value as string || ""}
                        placeholder="Anything to remember"
                        rows={2}
                        data-cy="event-description-input"
                        aria-invalid={!!errors.description && !!field.value}
                        aria-describedby={errors.description && field.value ? "description-error" : undefined}
                      />
                      {errors.description && field.value && (
                        <p id="description-error" role="alert" className="text-xs text-destructive">
                          {errors.description.message}
                        </p>
                      )}
                    </div>
                  )}
                />
            </div>
          </FormCard>
        </form>

        <ResponsiveDialogFooter>
          <Button
            size="lg"
            icon={<Check aria-hidden="true" />}
            type="submit"
            form="event-dialog-form"
            disabled={!isValid || isSubmitting}
            data-cy="event-save-button"
          >
            {isSubmitting ? "Saving..." : "Save event"}
          </Button>
          {event && onDelete && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" data-cy="event-delete-trigger">Delete event</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{`Delete ${event.title}?`}</AlertDialogTitle>
                  <AlertDialogDescription>The event and its reminders are removed for good.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction tone="danger" onClick={() => onDelete(event)} data-cy="event-confirm-delete">Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

// Each event category with its own icon, for the category picker.
const CATEGORY_OPTIONS: PickerOption<string>[] = EVENT_CATEGORIES.map((c) => ({
  value: c.value,
  label: c.label,
  icon: EVENT_CATEGORY_ICONS[c.value],
  group: "Category",
}));

export function EventDialog(props: EventDialogProps) {
  return <EventDialogInner key={props.event?.id ?? "new"} {...props} />;
}
