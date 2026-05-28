import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { EVENT_CATEGORIES, IMPACT_LEVELS } from "../constants";
import { Event } from "../types";

interface EventFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: Event;
  onSave: (event: Partial<Event>) => void;
}

export const EventFormDialog = ({
  open,
  onOpenChange,
  event,
  onSave,
}: EventFormDialogProps) => {
  const methods = useForm({
    defaultValues: event || {
      title: "",
      description: "",
      category: "personal",
      startDate: new Date().toISOString().split("T")[0],
      endDate: "",
      impactLevel: 3,
      tags: [],
    },
  });

  const { handleSubmit, control } = methods;

  const onSubmit = (data: Partial<Event>) => {
    onSave(data);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{event ? "Edit Event" : "Create Event"}</DialogTitle>
        </DialogHeader>
        <FormProvider {...methods}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Event Title</Label>
              <Controller
                control={control}
                name="title"
                rules={{ required: "Title is required" }}
                render={({ field }) => (
                  <Input {...field} placeholder="e.g. Product Launch" />
                )}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <Textarea {...field} placeholder="Add more details..." />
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
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger>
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
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label>Impact Level</Label>
                <Controller
                  control={control}
                  name="impactLevel"
                  render={({ field }) => (
                    <Select
                      onValueChange={(val) => field.onChange(parseInt(val))}
                      value={field.value?.toString()}
                    >
                      <SelectTrigger>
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
                  rules={{ required: "Start date is required" }}
                  render={({ field }) => <Input {...field} type="date" />}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="endDate">End Date (Optional)</Label>
                <Controller
                  control={control}
                  name="endDate"
                  render={({ field }) => <Input {...field} type="date" />}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tags">Tags (comma separated)</Label>
              <Controller
                control={control}
                name="tags"
                render={({ field }) => (
                  <Input
                    {...field}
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
                )}
              />
            </div>

            <DialogFooter className="pt-4 flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" className="w-full">
                Save Event
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
};
