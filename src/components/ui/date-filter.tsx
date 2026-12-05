"use client";

import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { DialogTitle } from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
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
export const PICKER_BODY_HEIGHT = "h-72";

type DrillView = "days" | "months" | "years";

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
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedby}
      className={cn(
        fitContent ? "h-9" : "h-14.5",
        "flex items-center gap-2 rounded-xl border border-input bg-card dark:bg-foreground/[0.04] dark:hover:bg-foreground/[0.07] px-3 text-xs font-medium text-foreground transition-colors text-left outline-none disabled:cursor-not-allowed disabled:opacity-50",
        fitContent ? "w-full min-w-0 flex-1" : "w-full",
      )}
    >
      <Icon className="size-3.5 text-muted-foreground shrink-0" />
      <span className={cn("truncate", !fitContent && "flex-1")}>{label}</span>
      <ChevronDown className="size-3.5 text-muted-foreground shrink-0" />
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
      className="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-foreground/[0.06]"
      aria-label={label}
    >
      {direction === "prev" ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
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
      <span className="rounded-md px-2 py-1 text-sm font-medium" {...dataAttr}>
        {value}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg px-2 py-1 text-sm font-semibold hover:bg-foreground/[0.06]"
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
    <div className={cn(PICKER_BODY_HEIGHT, "flex items-center")}>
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
                "rounded-xl px-2 py-3 text-xs hover:bg-foreground/[0.06]",
                isSelected && "bg-primary text-primary-foreground hover:bg-primary",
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
    <div className={cn(PICKER_BODY_HEIGHT, "flex items-center")}>
      <div className="grid w-full grid-cols-4 gap-1.5">
        {years.map((yr) => (
          <button
            key={yr}
            type="button"
            data-year-option={yr}
            onClick={() => onSelect(yr)}
            aria-selected={yr === selectedYear}
            className={cn(
              "rounded-xl px-2 py-3 text-xs hover:bg-foreground/[0.06]",
              yr === selectedYear && "bg-primary text-primary-foreground hover:bg-primary",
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
  const [open, setOpen] = useState(false);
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
  const heading = view === "months" ? "Select Month" : "Select Year";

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
        <ResponsiveDialogContent className="sm:max-w-64 p-4">
          <DialogTitle className="text-sm font-semibold pb-3 border-b border-border">{heading}</DialogTitle>
          <div className="flex items-center justify-between py-3">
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
              onClick={() => {
                const t = new Date();
                onChange(`${t.getFullYear()}-${pad2(t.getMonth() + 1)}`);
                setOpen(false);
              }}
              className="text-xs font-medium text-primary hover:underline"
            >
              This month
            </button>
          </div>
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

  const [open, setOpen] = useState(false);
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
  const heading = view === "days" ? "Select Date" : view === "months" ? "Select Month" : "Select Year";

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
        <ResponsiveDialogContent className="sm:max-w-72 p-4">
          <DialogTitle className="text-sm font-semibold pb-3 border-b border-border">{heading}</DialogTitle>

          <div className="flex items-center justify-between py-3">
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
            <div className={PICKER_BODY_HEIGHT}>
              <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[11px] text-muted-foreground">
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
                        "aspect-square rounded-full text-xs hover:bg-foreground/[0.06]",
                        isSelected(day) && "bg-primary text-primary-foreground hover:bg-primary",
                        !isSelected(day) && isToday(day) && "border border-primary",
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
              onClick={() => {
                const t = new Date();
                onChange(`${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`);
                setOpen(false);
              }}
              className="text-xs font-medium text-primary hover:underline"
            >
              Today
            </button>
          </div>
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
