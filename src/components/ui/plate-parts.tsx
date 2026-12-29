import { Check, type LucideIcon } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

const at = (p: number) => ({ "--p": Math.min(1, Math.max(0, Number.isFinite(p) ? p : 0)) }) as React.CSSProperties;

/** A part of a page: a heading over a list or a chart. `lifted` sits right under the notch, whose text is its heading. */
export function Block({ title, action, lifted, className, children, ...props }: Omit<React.ComponentProps<"section">, "title"> & { title?: string; action?: React.ReactNode; lifted?: boolean }) {
  return (
    <section aria-label={title} className={cn("pb-1", lifted ? "pt-0 md:pt-3.5 md:pb-3" : "pt-6.5 md:pt-3.5 md:pb-3", className)} {...props}>
      {title && (
        <div className={cn("mb-1.5 flex items-center justify-between gap-3", lifted && "max-md:sr-only")}>
          <h2 className="text-[1.4375rem] leading-tight font-bold tracking-[-0.035em]">{title}</h2>
          {/* An icon button lines up with the figures below it by its icon, not by its box. */}
          {action && <div className="flex shrink-0 items-center has-[>.size-11:last-child]:-mr-2.75">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

interface RowProps extends Omit<React.ComponentProps<"div">, "title"> {
  icon?: LucideIcon;
  title: React.ReactNode;
  sub?: React.ReactNode;
  /** At the right: an amount, a time. */
  value?: React.ReactNode;
  valueSub?: React.ReactNode;
  /** 0 to 1: a level across the row. */
  level?: number;
  over?: boolean;
  /** Finished: the title steps back. */
  done?: boolean;
  /** Opens the row's thing. The whole row is the target, `end` stays on its own. */
  onOpen?: () => void;
  openLabel?: string;
  openCy?: string;
  /** Controls of its own: a Tick, an icon button. */
  end?: React.ReactNode;
}

/** One line of a list. In place of cards everywhere. */
export function Row({ icon: Icon, title, sub, value, valueSub, level, over, done, onOpen, openLabel, openCy, end, className, children, ...props }: RowProps) {
  const name = <span className={cn("line-clamp-2 text-[1.0625rem] leading-snug font-semibold wrap-break-word", done && "opacity-60")}>{title}</span>;
  return (
    <div className={cn("relative flex min-h-17.5 flex-wrap items-center gap-x-3.5 border-b border-border py-3", className)} {...props}>
      {Icon && <Icon aria-hidden="true" className="size-5.5 shrink-0 text-muted-foreground" />}
      <div className="min-w-0 flex-1">
        {onOpen ? (
          <button type="button" onClick={onOpen} aria-label={openLabel} data-cy={openCy} className="block w-full cursor-pointer text-left outline-none before:absolute before:inset-0 focus-visible:underline">
            {name}
          </button>
        ) : name}
        {sub && <div className={cn("mt-0.5 text-[0.9375rem] leading-snug text-muted-foreground", over && "text-destructive")}>{sub}</div>}
      </div>
      {value !== undefined && (
        <div className="text-right whitespace-nowrap">
          <div className="text-[1.1875rem] leading-tight font-bold tracking-[-0.03em] tabular-nums">{value}</div>
          {valueSub && <div className="mt-0.5 text-[0.9375rem] text-muted-foreground">{valueSub}</div>}
        </div>
      )}
      {end && <div className="relative flex shrink-0 items-center">{end}</div>}
      {level !== undefined && <Level value={level} over={over} className="mt-2.5 basis-full" />}
      {children}
    </div>
  );
}

/** How far along something is, 0 to 1. */
export function Level({ value, over, label, className }: { value: number; over?: boolean; label?: string; className?: string }) {
  const now = Math.round(Math.min(1, Math.max(0, value || 0)) * 100);
  return (
    <span
      role={label ? "progressbar" : undefined}
      aria-label={label}
      aria-valuenow={label ? now : undefined}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      aria-hidden={label ? undefined : true}
      data-over={over || undefined}
      className={cn("level", className)}
      style={at(value)}
    />
  );
}

/** The square at the end of a row that is ticked off. */
export function Tick({ checked, className, ...props }: Omit<React.ComponentProps<"button">, "children"> & { checked: boolean }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={cn("-mr-2 grid size-11.5 cursor-pointer place-items-center outline-none disabled:opacity-50 focus-visible:[&>span]:outline-2 focus-visible:[&>span]:outline-offset-2", className)}
      {...props}
    >
      <span className={cn("grid size-7.5 place-items-center outline-ring transition-[background-color,box-shadow] duration-200", checked ? "bg-primary text-primary-foreground" : "shadow-[inset_0_0_0_2px_var(--muted-foreground)]")}>
        <Check aria-hidden="true" strokeWidth={2.75} className={cn("size-4.5 transition-transform duration-300 ease-(--ease-snap)", !checked && "scale-0")} />
      </span>
    </button>
  );
}

/** A figure in a list of figures: the name at the left, the number large at the right. */
export function Stat({ label, sub, value, level, ...props }: Omit<React.ComponentProps<"div">, "title"> & { label: React.ReactNode; sub?: React.ReactNode; value: React.ReactNode; level?: number }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 border-b border-border py-3" {...props}>
      <div className="min-w-0">
        <div className="text-[1.0625rem] font-semibold">{label}</div>
        {sub && <div className="text-[0.9375rem] text-muted-foreground">{sub}</div>}
      </div>
      <div className="text-right text-[2.5rem] leading-none font-bold tracking-[-0.055em] whitespace-nowrap tabular-nums">{value}</div>
      {level !== undefined && <Level value={level} className="col-span-2 mt-2.5" />}
    </div>
  );
}

/** A few bars, one of them the current. For days, weeks or months; bigger data goes to recharts. */
export function Bars({ data, label, format = String }: { data: { label: string; value: number; now?: boolean }[]; label: string; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}`} className="flex h-42 gap-1">
      {data.map((d, i) => (
        <div key={`${d.label}${i}`} className="flex min-w-0 flex-1 flex-col justify-end text-center">
          <b className="truncate text-sm">{d.value ? format(d.value) : ""}</b>
          <i className={cn("mt-1 mb-1.5 transition-[height] duration-700", d.value > 0 && "[clip-path:polygon(0_0.5625rem,100%_0,100%_100%,0_100%)]", d.now ? "bg-(--level)" : "bg-plate-rest")} style={{ height: `${Math.max(d.value ? 10 : 2, (d.value / max) * 112)}px` }} />
          <small className={cn("truncate text-[0.8125rem]", d.now ? "font-semibold" : "text-muted-foreground")}>{d.label}</small>
        </div>
      ))}
    </div>
  );
}

/** Seven days of several things: a filled cell for every day it was done. */
export function WeekGrid({ rows, days, dataCy }: { rows: { id: string; name: string; done: boolean[] }[]; days: string[]; dataCy?: string }) {
  const grid = "grid min-h-8.5 grid-cols-[minmax(0,1fr)_repeat(7,1.75rem)] items-center gap-1";
  return (
    <div>
      <div className={grid} aria-hidden="true">
        <span />
        {days.map((d, i) => <small key={i} className="text-center text-xs text-muted-foreground">{d.slice(0, 1)}</small>)}
      </div>
      {rows.map((r) => (
        <div key={r.id} role="list" aria-label={`${r.name}, last 7 days, ${r.done.filter(Boolean).length} done`} data-cy={dataCy} className={grid}>
          <span className="line-clamp-2 pr-2 text-[0.9375rem] leading-tight wrap-break-word" aria-hidden="true">{r.name}</span>
          {r.done.map((done, i) => (
            <span key={i} role="listitem" aria-label={`${days[i]}: ${done ? "done" : "not done"}`} className={cn("h-7", done ? "bg-(--level) [clip-path:polygon(0_0,100%_0,72%_100%,0_100%)]" : "bg-tint")} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Something worth saying, on a pale plate with the notch of the cut. */
export function Note({ title, children, action, className, ...props }: Omit<React.ComponentProps<"div">, "title"> & { title: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className={cn("plate on-pale px-5 pt-5 pb-9 [clip-path:polygon(0_0,100%_0,100%_calc(100%-1rem),calc(50%+0.625rem)_calc(100%-1rem),calc(50%-0.625rem)_100%,0_100%)]", className)} {...props}>
      <div className="text-xl leading-tight font-bold tracking-tight">{title}</div>
      {children && <div className="mt-1 text-muted-foreground">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
