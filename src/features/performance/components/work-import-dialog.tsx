"use client";

import { Button } from "@/components/ui/button";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FormCard } from "@/components/ui/form-card";
import { Label } from "@/components/ui/label";
import { Segments } from "@/components/ui/segments";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import type { WorkSchedule } from "@/lib/prefs/types";
import { toLocalDateKey } from "@/utils/date-key";
import { Upload } from "lucide-react";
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
    <>
      <form
        id="work-import-form"
        className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5"
        onSubmit={handleSubmit((values) => onCopy(prompt, toSchedule(values)))}
      >
        <FormCard title="Work history">
          <div data-slot="plain" className="space-y-2 border-b border-border py-3">
            <span className="font-medium text-muted-foreground">What</span>
            <Controller
              control={control}
              name="scope"
              render={({ field }) => (
                <Segments
                  label="What to collect"
                  dataCy="work-scope"
                  value={field.value}
                  onValueChange={field.onChange}
                  options={[
                    { value: "full", label: "Full history" },
                    { value: "day", label: "One day" },
                  ]}
                />
              )}
            />
          </div>
          {scope === "day" && (
            <div>
              <Label>Day</Label>
              <Controller
                control={control}
                name="date"
                render={({ field }) => (
                  <DateFilter value={field.value} onChange={(v) => field.onChange(v || toLocalDateKey(Date.now()))} dataCy="work-prompt-date" />
                )}
              />
            </div>
          )}
          <div>
            <Label htmlFor="work-emails">Your git emails</Label>
            <Input id="work-emails" data-cy="work-emails" placeholder="you@example.com" {...register("emails")} />
          </div>
          <div>
            <Label htmlFor="work-hours">Hours a day</Label>
            <Input
              id="work-hours"
              type="number"
              step="0.5"
              data-cy="work-hours"
              {...register("dailyHours", { valueAsNumber: true, required: true, min: 1, max: 24 })}
            />
          </div>
          {errors.dailyHours && (
            <p role="alert" className="pt-1 text-destructive">Enter between 1 and 24 hours.</p>
          )}
          <Controller
            control={control}
            name="weekdays"
            render={({ field }) => (
              <div data-slot="plain" className="space-y-2 border-b border-border py-3" role="group" aria-label="Working days">
                <span className="font-medium text-muted-foreground">Working days</span>
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAYS.map((label, day) => {
                    const on = field.value.includes(day);
                    return (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={on}
                        onClick={() => field.onChange(on ? field.value.filter((d) => d !== day) : [...field.value, day])}
                        className="h-11 cursor-pointer bg-tint text-[0.9375rem] font-semibold text-muted-foreground outline-none focus-visible:underline aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          />
        </FormCard>
        <ol className="space-y-2.5 py-4">
          <li className="flex gap-4"><b className="text-xl leading-tight">1</b>Copy the prompt and give it to your coding agent.</li>
          <li className="flex gap-4"><b className="text-xl leading-tight">2</b>Import the file it writes.</li>
        </ol>
        <details className="border-t border-border">
          <summary className="flex h-12 cursor-pointer items-center font-medium">Read the prompt</summary>
          <pre data-cy="work-prompt" className="max-h-40 overflow-y-auto bg-tint p-3 text-[0.8125rem] whitespace-pre-wrap wrap-break-word">
            {prompt}
          </pre>
        </details>
        <p className="py-3 text-[0.9375rem] text-muted-foreground">
          Importing a date again replaces it. Commit subjects and ticket titles are saved here and in your Drive backup.
        </p>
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
      </form>
      <ResponsiveDialogFooter>
        <Button size="lg" type="button" icon={<Upload aria-hidden="true" />} disabled={isImporting} onClick={() => fileRef.current?.click()}>
          {isImporting ? "Importing..." : "Import the file"}
        </Button>
        <Button type="submit" form="work-import-form" variant="ghost" data-cy="work-copy-prompt">
          Copy the prompt
        </Button>
      </ResponsiveDialogFooter>
    </>
  );
}

export function WorkImportDialog({ open, onOpenChange, ...props }: WorkImportDialogProps) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage plates="navy-pale">
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>Bring in your work history</DialogTitle>
          <DialogDescription>Git commits and Plane tickets, collected by your agent.</DialogDescription>
        </ResponsiveDialogHeader>
        {open && <WorkImportForm {...props} />}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
