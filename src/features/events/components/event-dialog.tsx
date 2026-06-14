import React from "react";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DateFilter } from "@/components/ui/date-filter";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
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
import { useToast } from "@/hooks/use-toast";
import { isDuplicateEvent } from "@/lib/validation/duplicate-checks/event.validator";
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
  onSave: (event: Partial<Event>) => void;
}

function EventDialogInner({
  open,
  onOpenChange,
  event,
  onSave,
}: EventDialogProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const isEditing = !!event;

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

    if (!isEditing) {
      const isDup = await isDuplicateEvent(
        data.title,
        data.startDate,
        currentEmail,
      );
      if (isDup) {
        toast({
          variant: "destructive",
          title: "Duplicate Record",
          description: "This event already exists.",
        });
        return;
      }
    }

    onSave(data);
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>{event ? "Edit Event" : "Create Event"}</DialogTitle>
          <DialogDescription>
            {event
              ? "Update the details of this life event."
              : "Track a key milestone or contextual life event."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Event Title</Label>
            <Controller
              control={control}
              name="title"
              render={({ field }) => (
                <div className="space-y-1">
                  <Input
                    {...field}
                    value={field.value as string || ""}
                    placeholder="e.g. Product Launch"
                    data-cy="event-title-input"
                  />
                  {errors.title && (
                    <p className="text-xs text-destructive">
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
                    value={field.value as string || ""}
                    placeholder="Add more details..."
                    data-cy="event-description-input"
                  />
                  {errors.description && (
                    <p className="text-xs text-destructive">
                      {errors.description.message}
                    </p>
                  )}
                </div>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Category</Label>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <div className="space-y-1">
                    <Select
                      onValueChange={field.onChange}
                      value={field.value as string}
                    >
                      <SelectTrigger data-cy="event-category-select">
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
                    {errors.category && (
                      <p className="text-xs text-destructive">
                        {errors.category.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>

            <div className="space-y-2">
              <Label>Impact Level</Label>
              <Controller
                control={control}
                name="impactLevel"
                render={({ field }) => (
                  <div className="space-y-1">
                    <Select
                      onValueChange={(val) => field.onChange(parseInt(val))}
                      value={field.value?.toString()}
                    >
                      <SelectTrigger data-cy="event-impact-select">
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
                    {errors.impactLevel && (
                      <p className="text-xs text-destructive">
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
                      value={(field.value as string) ?? ""}
                      onChange={field.onChange}
                      variant="full"
                      dataCy="event-start-date-input"
                    />
                    {errors.startDate && (
                      <p className="text-xs text-destructive">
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
                      value={(field.value as string) ?? ""}
                      onChange={field.onChange}
                      variant="full"
                      dataCy="event-end-date-input"
                    />
                    {errors.endDate && (
                      <p className="text-xs text-destructive">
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
                  />
                  {errors.tags && (
                    <p className="text-xs text-destructive">
                      {errors.tags.message}
                    </p>
                  )}
                </div>
              )}
            />
          </div>
        </div>
        <DialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            onClick={handleSubmit(onSubmit)}
            disabled={!isValid || isSubmitting}
            data-cy="event-save-button"
          >
            {event ? "Save Changes" : "Save Event"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function EventDialog(props: EventDialogProps) {
  return <EventDialogInner key={props.event?.id ?? "new"} {...props} />;
}
