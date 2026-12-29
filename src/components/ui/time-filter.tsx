"use client";

import { Clock, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePickerRoute } from "@/hooks/use-picker-route";
import { cn } from "@/lib/utils";
import { Segments } from "@/components/ui/segments";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
} from "@/components/ui/responsive-dialog";
import {
  PickerFooter,
  PickerHeader,
} from "@/components/ui/date-filter";

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const PERIODS = ["AM", "PM"] as const;
type Period = (typeof PERIODS)[number];

// Common reminder times, one tap each (24-hour "HH:MM").
const PRESETS = [
  { value: "06:00", label: "6:00 AM" },
  { value: "08:00", label: "8:00 AM" },
  { value: "12:00", label: "12:00 PM" },
  { value: "18:00", label: "6:00 PM" },
  { value: "21:00", label: "9:00 PM" },
];

const pad2 = (n: number) => String(n).padStart(2, "0");

function formatTime(value: string): string {
  if (!value) return "Set time";
  const [h, m] = value.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${pad2(m)} ${period}`;
}

interface TimeFilterProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  dataCy?: string;
}

/** One scrolling column of 44px rows that snaps and keeps the choice in view. */
function Wheel({
  label,
  values,
  selected,
  attr,
  onSelect,
  open,
}: {
  label: string;
  values: number[];
  selected: number | null;
  attr: "data-hour" | "data-minute";
  onSelect: (v: number) => void;
  open: boolean;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  // Open already scrolled to the current choice, not to the top of the list.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      const list = listRef.current;
      const active = list?.querySelector<HTMLElement>("[aria-pressed='true']");
      if (list && active) {
        list.scrollTop = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-[0.9375rem] font-medium text-muted-foreground">{label}</p>
      <div
        ref={listRef}
        role="group"
        aria-label={label}
        className="no-scrollbar relative h-55 snap-y snap-mandatory overflow-y-auto overscroll-contain bg-tint"
      >
        {values.map((v) => {
          const isSelected = selected === v;
          return (
            <button
              key={v}
              type="button"
              {...{ [attr]: v }}
              aria-pressed={isSelected}
              onClick={() => onSelect(v)}
              className={cn(
                "flex h-11 w-full cursor-pointer snap-center items-center justify-center text-[1.0625rem] font-semibold tabular-nums outline-none focus-visible:underline",
                isSelected
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-tint",
              )}
            >
              {pad2(v)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TimeFilter({ value, onChange, disabled = false, dataCy }: TimeFilterProps) {
  const [h24, m] = value ? value.split(":").map(Number) : [null, null];
  const [open, setOpen] = usePickerRoute(dataCy);
  const [draftHour12, setDraftHour12] = useState<number | null>(
    h24 != null ? h24 % 12 || 12 : null,
  );
  const [draftMinute, setDraftMinute] = useState<number | null>(m ?? null);
  const [draftPeriod, setDraftPeriod] = useState<Period | null>(
    h24 != null ? (h24 >= 12 ? "PM" : "AM") : null,
  );

  const openPicker = () => {
    setDraftHour12(h24 != null ? h24 % 12 || 12 : new Date().getHours() % 12 || 12);
    setDraftMinute(m ?? new Date().getMinutes());
    setDraftPeriod(h24 != null ? (h24 >= 12 ? "PM" : "AM") : new Date().getHours() >= 12 ? "PM" : "AM");
    setOpen(true);
  };

  const applyPreset = (preset: string) => {
    const [ph, pm] = preset.split(":").map(Number);
    setDraftHour12(ph % 12 || 12);
    setDraftMinute(pm);
    setDraftPeriod(ph >= 12 ? "PM" : "AM");
  };

  const confirm = () => {
    if (draftHour12 == null || draftMinute == null || draftPeriod == null) return;
    let hour24 = draftHour12 % 12;
    if (draftPeriod === "PM") hour24 += 12;
    onChange(`${pad2(hour24)}:${pad2(draftMinute)}`);
    setOpen(false);
  };

  const draftReady = draftHour12 != null && draftMinute != null && draftPeriod != null;
  const draft24 = draftReady
    ? `${pad2((draftHour12 % 12) + (draftPeriod === "PM" ? 12 : 0))}:${pad2(draftMinute)}`
    : "";

  return (
    <>
      {/* Same look as every other field on the form (see DateFilter). */}
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled}
        data-cy={dataCy}
        data-slot="date-trigger"
        className="flex h-13.5 w-full cursor-pointer items-center gap-2 bg-tint px-3.5 text-left text-[1.0625rem] font-medium text-foreground outline-none transition-shadow focus-visible:shadow-[inset_0_-3px_0_var(--ring)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Clock className="size-4.5 shrink-0 text-muted-foreground in-data-[slot=form-card]:hidden" />
        <span className={cn("flex-1 truncate in-data-[slot=form-card]:text-right", !value && "text-muted-foreground")}>
          {formatTime(value)}
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </button>

      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent>
          <PickerHeader title="What time?" description="Choose the hour, minute and AM or PM." />

          {/* Live readout of what Done will save, with AM / PM beside it. */}
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
            <p className="pb-3 text-[3.5rem] leading-none font-bold tracking-[-0.055em] tabular-nums" aria-live="polite" data-cy="time-picker-readout">
              {draftReady ? `${draftHour12}:${pad2(draftMinute)}` : "--:--"}
            </p>
            <Segments
              label="AM or PM"
              value={draftPeriod ?? undefined}
              onValueChange={(p) => setDraftPeriod(p)}
              options={PERIODS.map((p) => ({ value: p, label: p }))}
            />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Wheel label="Hour" values={HOURS} selected={draftHour12} attr="data-hour" onSelect={setDraftHour12} open={open} />
              <Wheel label="Minute" values={MINUTES} selected={draftMinute} attr="data-minute" onSelect={setDraftMinute} open={open} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Quick times">
              {PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => applyPreset(p.value)}
                  aria-pressed={draft24 === p.value}
                  className={cn(
                    "h-10 cursor-pointer px-3 text-[0.9375rem] font-medium outline-none focus-visible:underline",
                    draft24 === p.value ? "bg-foreground text-background" : "bg-tint",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <PickerFooter
            onClear={() => {
              onChange("");
              setOpen(false);
            }}
            actionLabel="Done"
            actionDataCy="time-picker-done"
            onAction={confirm}
          />
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
