"use client";

import { Button } from "@/components/ui/button";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import type { WorkSchedule } from "@/lib/prefs/types";
import { toLocalDateKey } from "@/utils/date-key";
import { Copy, Upload } from "lucide-react";
import { useRef } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { buildWorkPrompt } from "../constants/work-prompt";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DEFAULT_SCHEDULE: WorkSchedule = { emails: "", dailyHours: 8, weekdays: [1, 2, 3, 4, 5] };

interface WorkImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule: WorkSchedule | null;
  isImporting: boolean;
  onCopy: (prompt: string, schedule: WorkSchedule) => void;
  onImport: (file: File, schedule: WorkSchedule) => void;
}

type FormValues = WorkSchedule & { scope: "full" | "day"; date: string };

function WorkImportForm({ schedule, isImporting, onCopy, onImport }: Omit<WorkImportDialogProps, "open" | "onOpenChange">) {
  const fileRef = useRef<HTMLInputElement>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { ...(schedule ?? DEFAULT_SCHEDULE), scope: "full", date: toLocalDateKey(Date.now()) },
  });
  const [emails, scope, date] = useWatch({ control, name: ["emails", "scope", "date"] });
  const prompt = buildWorkPrompt({ emails, date: scope === "day" ? date : undefined });

  const toSchedule = ({ emails, dailyHours, weekdays }: FormValues): WorkSchedule => ({ emails, dailyHours, weekdays });

  return (
    <form
      className="flex-1 overflow-y-auto px-6 py-4 space-y-5"
      onSubmit={handleSubmit((values) => onCopy(prompt, toSchedule(values)))}
    >
      <div className="space-y-2">
        <Label htmlFor="work-emails">Your git author emails</Label>
        <Input id="work-emails" data-cy="work-emails" placeholder="you@example.com, you@work.example" {...register("emails")} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="work-hours">Working hours a day</Label>
        <Input
          id="work-hours"
          type="number"
          step="0.5"
          data-cy="work-hours"
          {...register("dailyHours", { valueAsNumber: true, required: true, min: 1, max: 24 })}
        />
        {errors.dailyHours && (
          <p role="alert" className="text-xs text-destructive">Enter between 1 and 24 hours.</p>
        )}
      </div>

      <Controller
        control={control}
        name="weekdays"
        render={({ field }) => (
          <div className="space-y-2" role="group" aria-label="Working days">
            <Label>Working days</Label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((label, day) => {
                const on = field.value.includes(day);
                return (
                  <Button
                    key={label}
                    type="button"
                    size="sm"
                    variant={on ? "default" : "outline"}
                    aria-pressed={on}
                    onClick={() => field.onChange(on ? field.value.filter((d) => d !== day) : [...field.value, day])}
                  >
                    {label}
                  </Button>
                );
              })}
            </div>
          </div>
        )}
      />

      <div className="space-y-2">
        <Label>1. Copy the prompt and give it to your agent</Label>
        <Controller
          control={control}
          name="scope"
          render={({ field }) => (
            <NavTabs
              fullWidth
              value={field.value}
              onValueChange={field.onChange}
              tabs={[
                { value: "full", label: "Full history" },
                { value: "day", label: "One day" },
              ]}
            />
          )}
        />
        {scope === "day" && (
          <Controller
            control={control}
            name="date"
            render={({ field }) => (
              <DateFilter
                value={field.value}
                onChange={(v) => field.onChange(v || toLocalDateKey(Date.now()))}
                dataCy="work-prompt-date"
              />
            )}
          />
        )}
        <pre
          data-cy="work-prompt"
          className="max-h-40 overflow-y-auto rounded-xl bg-foreground/6 p-3 text-xs whitespace-pre-wrap wrap-break-word"
        >
          {prompt}
        </pre>
        <Button type="submit" variant="outline" className="w-full gap-2" data-cy="work-copy-prompt">
          <Copy className="size-4" aria-hidden="true" />
          Copy prompt
        </Button>
      </div>

      <div className="space-y-2">
        <Label>2. Import the file it writes</Label>
        <input
          ref={fileRef}
          type="file"
          accept=".ndjson,.jsonl,application/x-ndjson"
          className="hidden"
          data-cy="work-file-input"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void handleSubmit((values) => onImport(file, toSchedule(values)))();
          }}
        />
        <Button type="button" className="w-full gap-2" disabled={isImporting} onClick={() => fileRef.current?.click()}>
          <Upload className="size-4" aria-hidden="true" />
          {isImporting ? "Importing..." : "Choose file"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Importing a date again replaces it. Commit subjects and ticket titles are saved here and in your Drive backup.
        </p>
      </div>
    </form>
  );
}

export function WorkImportDialog({ open, onOpenChange, ...props }: WorkImportDialogProps) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col max-h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>Import work history</DialogTitle>
          <DialogDescription>Git commits and Plane tickets, collected by your agent.</DialogDescription>
        </ResponsiveDialogHeader>
        {open && <WorkImportForm {...props} />}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
