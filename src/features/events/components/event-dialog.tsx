import React from "react";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { DateFilter } from "@/components/ui/date-filter";
import { Input } from "@/components/ui/input";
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
import { Controller, useForm } from "react-hook-form";
import { EVENT_CATEGORIES, IMPACT_LEVELS } from "../constants";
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
          impactLevel: event.impactLevel,
          tags: event.tags,
        }
      : {
          title: "",
          description: "",
          category: "personal",
          startDate: new Date().toISOString().split("T")[0],
          endDate: "",
          impactLevel: 3,
          tags: [],
        },
    mode: "onChange",
  });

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
    await onSave({ ...data, tags: sanitizedTags });
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b max-md:[&_[data-slot=dialog-description]]:truncate">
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
          className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="title">Event Title</Label>
            <Controller
              control={control}
              name="title"
              render={({ field }) => (
                <div className="space-y-1">
                  <Input
                    {...field}
                    id="title"
                    value={field.value as string || ""}
                    placeholder="e.g. Product Launch"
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
                <div className="space-y-1">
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

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <div className="space-y-1">
                    <Select
                      onValueChange={field.onChange}
                      value={field.value as string}
                    >
                      <SelectTrigger
                        id="category"
                        data-cy="event-category-select"
                        aria-invalid={!!errors.category && !!field.value}
                        aria-describedby={errors.category && field.value ? "category-error" : undefined}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {EVENT_CATEGORIES.map((cat) => (
                          <SelectItem key={cat.value} value={cat.value}>
                            {cat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                  <div className="space-y-1">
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

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date</Label>
              <Controller
                control={control}
                name="startDate"
                render={({ field }) => (
                  <div className="space-y-1">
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
                  <div className="space-y-1">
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
            <Label htmlFor="tags">Tags (comma separated)</Label>
            <Controller
              control={control}
              name="tags"
              render={({ field }) => (
                <div className="space-y-1">
                  <Input
                    {...field}
                    id="tags"
                    data-cy="event-tags-input"
                    value={
                      Array.isArray(field.value) ? field.value.join(", ") : ""
                    }
                    onChange={(e) =>
                      field.onChange(
                        e.target.value.split(",").map((t) => t.trim()),
                      )
                    }
                    placeholder="work, milestone, urgent"
                    aria-invalid={!!errors.tags && (field.value?.length ?? 0) > 0}
                    aria-describedby={errors.tags && (field.value?.length ?? 0) > 0 ? "tags-error" : undefined}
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
        </form>
        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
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

export function EventDialog(props: EventDialogProps) {
  return <EventDialogInner key={props.event?.id ?? "new"} {...props} />;
}
