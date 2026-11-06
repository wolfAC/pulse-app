"use client";

import { Clock, ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { DialogTitle } from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
} from "@/components/ui/responsive-dialog";
import { PICKER_BODY_HEIGHT } from "@/components/ui/date-filter";

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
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

export function TimeFilter({ value, onChange, disabled = false, dataCy }: TimeFilterProps) {
  const [h24, m] = value ? value.split(":").map(Number) : [null, null];
  const [open, setOpen] = useState(false);
  const [draftHour12, setDraftHour12] = useState<number | null>(
    h24 != null ? h24 % 12 || 12 : null,
  );
  const [draftMinute, setDraftMinute] = useState<number | null>(m ?? null);
  const [draftPeriod, setDraftPeriod] = useState<"AM" | "PM" | null>(
    h24 != null ? (h24 >= 12 ? "PM" : "AM") : null,
  );

  const openPicker = () => {
    setDraftHour12(h24 != null ? h24 % 12 || 12 : new Date().getHours() % 12 || 12);
    setDraftMinute(m ?? new Date().getMinutes());
    setDraftPeriod(h24 != null ? (h24 >= 12 ? "PM" : "AM") : new Date().getHours() >= 12 ? "PM" : "AM");
    setOpen(true);
  };

  const confirm = () => {
    if (draftHour12 == null || draftMinute == null || draftPeriod == null) return;
    let hour24 = draftHour12 % 12;
    if (draftPeriod === "PM") hour24 += 12;
    onChange(`${pad2(hour24)}:${pad2(draftMinute)}`);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled}
        data-cy={dataCy}
        className="h-9 w-full flex items-center gap-2 rounded-xl border border-input bg-card dark:bg-foreground/[0.04] dark:hover:bg-foreground/[0.07] px-3 text-xs font-medium text-foreground transition-colors text-left outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Clock className="size-3.5 text-muted-foreground shrink-0" />
        <span className="flex-1 truncate">{formatTime(value)}</span>
        <ChevronDown className="size-3.5 text-muted-foreground shrink-0" />
      </button>
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent className="sm:max-w-64 p-4">
          <DialogTitle className="text-sm font-semibold pb-3 border-b border-border">Select Time</DialogTitle>
          <div className="grid grid-cols-3 gap-2 py-3">
            <div className="space-y-1">
              <p className="text-center text-[11px] text-muted-foreground">Hour</p>
              <div className={cn(PICKER_BODY_HEIGHT, "overflow-y-auto rounded-xl border border-border")}>
                {HOURS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    data-hour={h}
                    onClick={() => setDraftHour12(h)}
                    className={cn(
                      "w-full py-1.5 text-xs hover:bg-accent",
                      draftHour12 === h && "bg-primary text-primary-foreground hover:bg-primary",
                    )}
                  >
                    {pad2(h)}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-center text-[11px] text-muted-foreground">Minute</p>
              <div className={cn(PICKER_BODY_HEIGHT, "overflow-y-auto rounded-xl border border-border")}>
                {MINUTES.map((min) => (
                  <button
                    key={min}
                    type="button"
                    data-minute={min}
                    onClick={() => setDraftMinute(min)}
                    className={cn(
                      "w-full py-1.5 text-xs hover:bg-accent",
                      draftMinute === min && "bg-primary text-primary-foreground hover:bg-primary",
                    )}
                  >
                    {pad2(min)}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-center text-[11px] text-muted-foreground">Period</p>
              <div className={cn(PICKER_BODY_HEIGHT, "flex flex-col justify-center gap-1.5")}>
                {(["AM", "PM"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    data-period={p}
                    onClick={() => setDraftPeriod(p)}
                    className={cn(
                      "w-full rounded-lg py-1.5 text-xs hover:bg-foreground/[0.06]",
                      draftPeriod === p && "bg-primary text-primary-foreground hover:bg-primary",
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 mt-2 border-t border-border">
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
            <button
              type="button"
              data-cy="time-picker-done"
              onClick={confirm}
              className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Done
            </button>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
