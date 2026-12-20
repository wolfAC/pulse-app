import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** One heading style for every block on the Commitments tab: a title, one line of meta, and the actions for that block. */
export function SectionHeader({
  title,
  meta,
  metaCy,
  children,
}: {
  title: string;
  /** One short line under the title (totals, counts). */
  meta?: string;
  metaCy?: string;
  /** Buttons for this block, shown on the right. */
  children?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="truncate text-base font-semibold tracking-tight">{title}</h2>
        {meta ? (
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums" data-cy={metaCy}>
            {meta}
          </p>
        ) : null}
      </div>
      {children ? <div className="flex shrink-0 items-center gap-2">{children}</div> : null}
    </div>
  );
}

const TONES = {
  primary: "text-primary-emphasis",
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
  muted: "text-muted-foreground",
} as const;

export type Tone = keyof typeof TONES;

/** A rounded tile that holds one icon; the icon carries the colour. */
export function IconTile({ icon: Icon, tone = "primary", className }: { icon: LucideIcon; tone?: Tone; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("icon-tile size-10 rounded-xl", TONES[tone], className)}>
      <Icon className="size-4.5" strokeWidth={1.75} />
    </span>
  );
}

/** A label over a figure, on a soft tile. */
export function StatTile({
  label,
  value,
  cy,
  tone,
  className,
}: {
  label: string;
  value: string;
  cy: string;
  tone?: "bad";
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 rounded-2xl bg-foreground/5 px-3.5 py-3", className)}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 truncate text-[0.9375rem] font-semibold tabular-nums", tone === "bad" && "text-destructive")} data-cy={cy}>
        {value}
      </p>
    </div>
  );
}

/** Small caption that names a group of cards ("Owed to you", "Loans"). */
export function GroupLabel({ children }: { children: ReactNode }) {
  return <h3 className="px-1 text-xs font-medium text-muted-foreground">{children}</h3>;
}
