"use client";

import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { usePickerRoute } from "@/hooks/use-picker-route";
import { cn } from "@/lib/utils";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { MONTH_NAMES } from "@/lib/constants/app.constants";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const YEAR_RANGE_SIZE = 12;
const pad2 = (n: number) => String(n).padStart(2, "0");
const rangeStartFor = (year: number) => Math.floor(year / YEAR_RANGE_SIZE) * YEAR_RANGE_SIZE;

// Body of every picker dialog (this file and time-filter.tsx) is pinned to
// this height so switching between day/month/year views — or between picker
// types entirely — never resizes the dialog.
export const PICKER_BODY_HEIGHT = "h-80";

type DrillView = "days" | "months" | "years";

// Shared by the month, date and time pickers so they read the same.
export function PickerHeader({ title, description }: { title: string; description: string }) {
  return (
    <ResponsiveDialogHeader>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription className="sr-only">{description}</DialogDescription>
    </ResponsiveDialogHeader>
  );
}

/** One quick action and Clear. */
export function PickerFooter({
  onClear,
  actionLabel,
  onAction,
  actionDataCy,
}: {
  onClear: () => void;
  actionLabel: string;
  onAction: () => void;
  actionDataCy?: string;
}) {
  return (
    <ResponsiveDialogFooter>
      <Button type="button" size="lg" icon={<Check aria-hidden="true" />} data-cy={actionDataCy} onClick={onAction}>
        {actionLabel}
      </Button>
      <Button type="button" variant="ghost" onClick={onClear}>
        Clear
      </Button>
    </ResponsiveDialogFooter>
  );
}


interface DateFilterProps {
  value: string;
  onChange: (value: string) => void;
  variant?: "full" | "month";
  disabled?: boolean;
  dataCy?: string;
  id?: string;
  ariaInvalid?: boolean;
  ariaDescribedby?: string;
  fitContent?: boolean;
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function PickerTrigger({
  icon: Icon,
  label,
  disabled,
  dataCy,
  id,
  ariaInvalid,
  ariaDescribedby,
  fitContent,
  onClick,
}: {
  icon: typeof CalendarDays;
  label: string;
  disabled?: boolean;
  dataCy?: string;
  id?: string;
  ariaInvalid?: boolean;
  ariaDescribedby?: string;
  fitContent?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      id={id}
      onClick={onClick}
      disabled={disabled}
      data-cy={dataCy}
      data-slot="date-trigger"
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedby}
      className={cn(
        fitContent ? "h-11" : "h-13.5",
        "flex cursor-pointer items-center gap-2 bg-tint px-3.5 text-left font-medium text-foreground outline-none transition-shadow focus-visible:shadow-[inset_0_-3px_0_var(--ring)] disabled:cursor-not-allowed disabled:opacity-50",
        // Full-size fields use the same text size as Input; the compact
        // (fitContent) variant stays small for toolbars.
        fitContent ? "w-full min-w-0 flex-1 text-[0.9375rem]" : "w-full text-[1.0625rem]",
      )}
    >
      <Icon className={cn("shrink-0 text-muted-foreground in-data-[slot=form-card]:hidden", fitContent ? "size-4" : "size-4.5")} />
      <span className="flex-1 truncate in-data-[slot=form-card]:text-right">{label}</span>
      <ChevronDown className={cn("text-muted-foreground shrink-0", fitContent ? "size-3.5" : "size-4")} />
    </button>
  );
}

function NavArrow({
  direction,
  label,
  onClick,
}: {
  direction: "prev" | "next";
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex size-11 shrink-0 cursor-pointer items-center justify-center outline-none hover:bg-tint focus-visible:bg-tint"
      aria-label={label}
    >
      {direction === "prev" ? <ChevronLeft className="size-6" /> : <ChevronRight className="size-6" />}
    </button>
  );
}

function NavLabel({
  value,
  dataAttr,
  onClick,
}: {
  value: string;
  dataAttr?: Record<string, string | number>;
  onClick?: () => void;
}) {
  if (!onClick) {
    return (
      <span className="px-2 py-1 text-xl font-bold tracking-[-0.03em]" {...dataAttr}>
        {value}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer px-2 py-1 text-xl font-bold tracking-[-0.03em] outline-none hover:underline focus-visible:underline"
      {...dataAttr}
    >
      {value}
    </button>
  );
}

function MonthGrid({
  selectedYear,
  selectedMonth,
  viewYear,
  onSelect,
}: {
  selectedYear: number | null;
  selectedMonth: number | null; // 1-12
  viewYear: number;
  onSelect: (monthIndex: number) => void; // 0-11
}) {
  return (
    <div className={cn(PICKER_BODY_HEIGHT, "no-scrollbar mx-5 flex min-h-0 items-start overflow-y-auto")}>
      <div className="grid w-full grid-cols-4 gap-1.5">
        {MONTHS_SHORT.map((label, i) => {
          const isSelected = selectedYear === viewYear && selectedMonth === i + 1;
          return (
            <button
              key={label}
              type="button"
              data-month={i + 1}
              onClick={() => onSelect(i)}
              aria-selected={isSelected}
              className={cn(
                "slant h-14 cursor-pointer text-[1.0625rem] font-semibold outline-none hover:bg-tint focus-visible:bg-tint",
                isSelected && "bg-foreground text-background hover:bg-foreground focus-visible:bg-foreground",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function YearGrid({
  viewYear,
  selectedYear,
  onSelect,
}: {
  viewYear: number;
  selectedYear: number | null;
  onSelect: (year: number) => void;
}) {
  const rangeStart = rangeStartFor(viewYear);
  const years = Array.from({ length: YEAR_RANGE_SIZE }, (_, i) => rangeStart + i);
  return (
    <div className={cn(PICKER_BODY_HEIGHT, "no-scrollbar mx-5 flex min-h-0 items-start overflow-y-auto")}>
      <div className="grid w-full grid-cols-4 gap-1.5">
        {years.map((yr) => (
          <button
            key={yr}
            type="button"
            data-year-option={yr}
            onClick={() => onSelect(yr)}
            aria-selected={yr === selectedYear}
            className={cn(
              "slant h-14 cursor-pointer text-[1.0625rem] font-semibold outline-none hover:bg-tint focus-visible:bg-tint",
              yr === selectedYear && "bg-foreground text-background hover:bg-foreground focus-visible:bg-foreground",
            )}
          >
            {yr}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Month + year picker (DateFilter variant="month") — drills from a 12-month
// grid into a year grid and back, e.g. for the budget month field.
// ---------------------------------------------------------------------------

function MonthYearPicker({
  value,
  onChange,
  disabled,
  dataCy,
  id,
  ariaInvalid,
  ariaDescribedby,
  fitContent,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  dataCy?: string;
  id?: string;
  ariaInvalid?: boolean;
  ariaDescribedby?: string;
  fitContent?: boolean;
}) {
  const now = new Date();
  const [y, m] = value
    ? value.split("-").map(Number)
    : [now.getFullYear(), now.getMonth() + 1];
  const [open, setOpen] = usePickerRoute(id ?? dataCy);
  const [view, setView] = useState<"months" | "years">("months");
  const [viewYear, setViewYear] = useState(y);

  const label = value ? `${MONTH_NAMES[m - 1]} ${y}` : "Select month";

  const openPicker = () => {
    setViewYear(y);
    setView("months");
    setOpen(true);
  };

  const selectMonth = (monthIndex: number) => {
    onChange(`${viewYear}-${pad2(monthIndex + 1)}`);
    setOpen(false);
  };

  const selectYear = (year: number) => {
    setViewYear(year);
    setView("months");
  };

  const rangeStart = rangeStartFor(viewYear);
  const heading = view === "months" ? "Which month?" : "Which year?";
  const description =
    view === "months" ? "Choose the month to show." : "Choose a year, then pick a month.";

  return (
    <>
      <PickerTrigger
        icon={CalendarDays}
        label={label}
        disabled={disabled}
        dataCy={dataCy}
        id={id}
        ariaInvalid={ariaInvalid}
        ariaDescribedby={ariaDescribedby}
        fitContent={fitContent}
        onClick={openPicker}
      />
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent>
          <PickerHeader title={heading} description={description} />
          <div className="mx-5 flex items-center justify-between py-3">
            {view === "months" ? (
              <>
                <NavArrow direction="prev" label="Previous year" onClick={() => setViewYear((yr) => yr - 1)} />
                <NavLabel value={String(viewYear)} dataAttr={{ "data-year": viewYear }} onClick={() => setView("years")} />
                <NavArrow direction="next" label="Next year" onClick={() => setViewYear((yr) => yr + 1)} />
              </>
            ) : (
              <>
                <NavArrow direction="prev" label="Previous years" onClick={() => setViewYear((yr) => yr - YEAR_RANGE_SIZE)} />
                <NavLabel value={`${rangeStart} - ${rangeStart + YEAR_RANGE_SIZE - 1}`} />
                <NavArrow direction="next" label="Next years" onClick={() => setViewYear((yr) => yr + YEAR_RANGE_SIZE)} />
              </>
            )}
          </div>
          {view === "months" ? (
            <MonthGrid selectedYear={y} selectedMonth={m} viewYear={viewYear} onSelect={selectMonth} />
          ) : (
            <YearGrid viewYear={viewYear} selectedYear={y} onSelect={selectYear} />
          )}

          <PickerFooter
            onClear={() => {
              onChange("");
              setOpen(false);
            }}
            actionLabel="This month"
            onAction={() => {
              const t = new Date();
              onChange(`${t.getFullYear()}-${pad2(t.getMonth() + 1)}`);
              setOpen(false);
            }}
          />
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Full date picker (DateFilter variant="full", the default) — drills from a
// day-grid calendar into a month grid, then a year grid, and back down.
// ---------------------------------------------------------------------------

function CalendarPicker({
  value,
  onChange,
  disabled,
  dataCy,
  id,
  ariaInvalid,
  ariaDescribedby,
  fitContent,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  dataCy?: string;
  id?: string;
  ariaInvalid?: boolean;
  ariaDescribedby?: string;
  fitContent?: boolean;
}) {
  const now = new Date();
  const parsed = value ? value.split("-").map(Number) : null;
  const [py, pm, pd] = parsed ?? [now.getFullYear(), now.getMonth() + 1, now.getDate()];

  const [open, setOpen] = usePickerRoute(id ?? dataCy);
  const [view, setView] = useState<DrillView>("days");
  const [viewYear, setViewYear] = useState(py);
  const [viewMonth, setViewMonth] = useState(pm - 1); // 0-indexed

  const label = value ? `${pd} ${MONTH_NAMES[pm - 1]} ${py}` : "Select date";

  const openPicker = () => {
    setViewYear(py);
    setViewMonth(pm - 1);
    setView("days");
    setOpen(true);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((yr) => yr - 1);
    } else {
      setViewMonth((mo) => mo - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((yr) => yr + 1);
    } else {
      setViewMonth((mo) => mo + 1);
    }
  };

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const selectDay = (day: number) => {
    onChange(`${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`);
    setOpen(false);
  };

  const selectMonth = (monthIndex: number) => {
    setViewMonth(monthIndex);
    setView("days");
  };

  const selectYear = (year: number) => {
    setViewYear(year);
    setView("months");
  };

  const isSelected = (day: number) =>
    !!value && viewYear === py && viewMonth === pm - 1 && day === pd;
  const isToday = (day: number) =>
    viewYear === now.getFullYear() && viewMonth === now.getMonth() && day === now.getDate();

  const rangeStart = rangeStartFor(viewYear);
  const heading = view === "days" ? "Which day?" : view === "months" ? "Which month?" : "Which year?";
  const description =
    view === "days"
      ? "Pick a day."
      : view === "months"
        ? "Choose a month, then pick a day."
        : "Choose a year, then pick a month.";

  return (
    <>
      <PickerTrigger
        icon={CalendarDays}
        label={label}
        disabled={disabled}
        dataCy={dataCy}
        id={id}
        ariaInvalid={ariaInvalid}
        ariaDescribedby={ariaDescribedby}
        fitContent={fitContent}
        onClick={openPicker}
      />
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent>
          <PickerHeader title={heading} description={description} />

          <div className="mx-5 flex items-center justify-between py-3">
            {view === "days" && (
              <>
                <NavArrow direction="prev" label="Previous month" onClick={goPrevMonth} />
                <div className="flex items-center gap-1">
                  <NavLabel
                    value={MONTH_NAMES[viewMonth]}
                    dataAttr={{ "data-month": viewMonth + 1 }}
                    onClick={() => setView("months")}
                  />
                  <NavLabel
                    value={String(viewYear)}
                    dataAttr={{ "data-year": viewYear }}
                    onClick={() => setView("years")}
                  />
                </div>
                <NavArrow direction="next" label="Next month" onClick={goNextMonth} />
              </>
            )}
            {view === "months" && (
              <>
                <NavArrow direction="prev" label="Previous year" onClick={() => setViewYear((yr) => yr - 1)} />
                <NavLabel value={String(viewYear)} dataAttr={{ "data-year": viewYear }} onClick={() => setView("years")} />
                <NavArrow direction="next" label="Next year" onClick={() => setViewYear((yr) => yr + 1)} />
              </>
            )}
            {view === "years" && (
              <>
                <NavArrow direction="prev" label="Previous years" onClick={() => setViewYear((yr) => yr - YEAR_RANGE_SIZE)} />
                <NavLabel value={`${rangeStart} - ${rangeStart + YEAR_RANGE_SIZE - 1}`} />
                <NavArrow direction="next" label="Next years" onClick={() => setViewYear((yr) => yr + YEAR_RANGE_SIZE)} />
              </>
            )}
          </div>

          {view === "days" && (
            <div className={cn(PICKER_BODY_HEIGHT, "no-scrollbar mx-5 min-h-0 overflow-y-auto")}>
              <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[0.8125rem] text-muted-foreground">
                {WEEKDAYS.map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {cells.map((day, i) =>
                  day === null ? (
                    <div key={`blank-${i}`} />
                  ) : (
                    <button
                      key={day}
                      type="button"
                      data-day={day}
                      onClick={() => selectDay(day)}
                      aria-selected={isSelected(day)}
                      aria-current={isToday(day) ? "date" : undefined}
                      className={cn(
                        "slant h-11 cursor-pointer text-[1.0625rem] font-medium tabular-nums outline-none hover:bg-tint focus-visible:bg-tint",
                        isSelected(day) && "bg-foreground text-background hover:bg-foreground focus-visible:bg-foreground",
                        !isSelected(day) && isToday(day) && "font-bold text-primary-emphasis underline underline-offset-4",
                      )}
                    >
                      {day}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}
          {view === "months" && (
            <MonthGrid selectedYear={py} selectedMonth={pm} viewYear={viewYear} onSelect={selectMonth} />
          )}
          {view === "years" && <YearGrid viewYear={viewYear} selectedYear={py} onSelect={selectYear} />}

          <PickerFooter
            onClear={() => {
              onChange("");
              setOpen(false);
            }}
            actionLabel="Today"
            onAction={() => {
              const t = new Date();
              onChange(`${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`);
              setOpen(false);
            }}
          />
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}

export function DateFilter({
  value,
  onChange,
  variant = "full",
  disabled = false,
  dataCy,
  id,
  ariaInvalid,
  ariaDescribedby,
  fitContent = false,
}: DateFilterProps) {
  if (variant === "month") {
    return (
      <MonthYearPicker
        value={value}
        onChange={onChange}
        disabled={disabled}
        dataCy={dataCy}
        id={id}
        ariaInvalid={ariaInvalid}
        ariaDescribedby={ariaDescribedby}
        fitContent={fitContent}
      />
    );
  }

  return (
    <CalendarPicker
      value={value}
      onChange={onChange}
      disabled={disabled}
      dataCy={dataCy}
      id={id}
      ariaInvalid={ariaInvalid}
      ariaDescribedby={ariaDescribedby}
      fitContent={fitContent}
    />
  );
}
