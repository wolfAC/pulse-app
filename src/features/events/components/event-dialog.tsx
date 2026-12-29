import { toLocalDateKey } from "@/utils/date-key";
import { FormCard, FormColumns } from "@/components/ui/form-card";
import React from "react";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { DateFilter } from "@/components/ui/date-filter";
import { Input } from "@/components/ui/input";
import { TimeFilter } from "@/components/ui/time-filter";
import { Bell, Plus, X } from "lucide-react";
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
import { Briefcase, Heart, User, Wallet, Zap, type LucideIcon } from "lucide-react";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { EVENT_CATEGORIES, IMPACT_LEVELS } from "../constants";
import { formatClock } from "../lib/event-utils";
import { DEFAULT_START_TIME, REMINDER_PRESETS, reminderLabel } from "../lib/reminders";
import { Event } from "../types";

interface EventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: Event;
  onSave: (event: Partial<Event>) => Promise<void>;
}

function EventDialogInner({
  open,
  onOpenChange,
  event,
  onSave,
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
          description: event.description,
          category: event.category,
          startDate: event.startDate,
          endDate: event.endDate ?? "",
          startTime: event.startTime ?? "",
          reminders: event.reminders ?? [],
          impactLevel: event.impactLevel,
          tags: event.tags,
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
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate">
          <DialogTitle>{event ? "Edit Event" : "Create Event"}</DialogTitle>
          <DialogDescription>
            {event
              ? "Update the details of this life event."
              : "Track a key milestone or life event."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        <form
          id="event-dialog-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-5 [--fc-top:-1rem]"
        >
          <FormColumns>
            <FormCard title="Event">
              <div className="space-y-2">
                <Label htmlFor="title">Event Title</Label>
                <Controller
                  control={control}
                  name="title"
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <Input
                        {...field}
                        id="title"
                        value={field.value as string || ""}
                        placeholder="Product Launch"
                        data-cy="event-title-input"
                        aria-invalid={!!errors.title && !!field.value}
                        aria-describedby={errors.title && field.value ? "title-error" : undefined}
                      />
                      {errors.title && field.value && (
                        <p id="title-error" role="alert" className="text-xs text-destructive">
                          {errors.title.message}
                        </p>
                      )}
                    </div>
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Controller
                  control={control}
                  name="description"
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <Textarea
                        {...field}
                        id="description"
                        value={field.value as string || ""}
                        placeholder="Add more details..."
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

              <div className="space-y-2">
                <Label htmlFor="tags">Tags</Label>
                <Controller
                  control={control}
                  name="tags"
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <TagInput
                        id="tags"
                        dataCy="event-tags-input"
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
            </FormCard>
            <FormCard title="Details">
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Controller
                    control={control}
                    name="category"
                    render={({ field }) => (
                      <div className="space-y-1.5">
                        <OptionPicker
                          id="category"
                          dataCy="event-category-select"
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

                <div className="space-y-2">
                  <Label htmlFor="impactLevel">Impact Level</Label>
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date</Label>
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

                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date (Optional)</Label>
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="startTime">Start Time (Optional)</Label>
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

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="flex items-center gap-1.5">
                    <Bell className="size-3.5" aria-hidden="true" />
                    Reminders
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    data-cy="event-reminder-add"
                    disabled={!nextPreset || reminderFields.length >= 5}
                    onClick={() => nextPreset && addReminder({ offsetMin: nextPreset.value, note: "" })}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Add reminder
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {watch("startTime")
                    ? "Counted from the start time."
                    : `No start time set, so reminders count from ${formatClock(DEFAULT_START_TIME)}.`}
                </p>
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

            </FormCard>
          </FormColumns>
        </form>
        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button
            className="flex-1"
            type="submit"
            form="event-dialog-form"
            disabled={!isValid || isSubmitting}
            data-cy="event-save-button"
          >
            {isSubmitting && "Saving..."}
            {!isSubmitting && "Save"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}


// Each event category with its own icon, for the category picker.
const EVENT_CATEGORY_ICONS: Record<string, LucideIcon> = {
  personal: User,
  career: Briefcase,
  finance: Wallet,
  health: Heart,
  productivity: Zap,
};
const CATEGORY_OPTIONS: PickerOption<string>[] = EVENT_CATEGORIES.map((c) => ({
  value: c.value,
  label: c.label,
  icon: EVENT_CATEGORY_ICONS[c.value] ?? User,
  group: "Category",
}));

export function EventDialog(props: EventDialogProps) {
  return <EventDialogInner key={props.event?.id ?? "new"} {...props} />;
}
