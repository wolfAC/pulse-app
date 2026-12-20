import * as React from "react";

import { cn } from "@/lib/utils";

interface RingBaseProps {
  /** Outer size in px. */
  size?: number;
  /** Stroke width in px. */
  strokeWidth?: number;
  /** Spoken description of what the ring shows, e.g. "78 percent of the goal reached". */
  label: string;
  className?: string;
  /** Centre content (figure + caption). */
  children?: React.ReactNode;
}

function clamp(value: number) {
  return Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
}

function useGradientId() {
  // useId can contain characters that are awkward inside url(#…).
  return `ring-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

function Gradient({ id, size }: { id: string; size: number }) {
  return (
    <defs>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={size} y2={size}>
        <stop offset="0" style={{ stopColor: "var(--ring-from)" }} />
        <stop offset="1" style={{ stopColor: "var(--ring-to)" }} />
      </linearGradient>
    </defs>
  );
}

function RingShell({ size, label, className, children, svg }: { size: number; label: string; className?: string; children?: React.ReactNode; svg: React.ReactNode }) {
  return (
    <div role="img" aria-label={label} className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90 fill-none" aria-hidden="true">
        {svg}
      </svg>
      {children ? (
        <div className="absolute inset-0 grid place-content-center gap-0.5 text-center leading-none">{children}</div>
      ) : null}
    </div>
  );
}

/** A progress ring with a blue to violet gradient arc and rounded ends. `value` is 0–100. */
function Ring({ value, size = 104, strokeWidth = 11, label, className, children }: RingBaseProps & { value: number }) {
  const id = useGradientId();
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const dash = (c * clamp(value)) / 100;
  const cx = size / 2;
  return (
    <RingShell
      size={size}
      label={label}
      className={className}
      svg={
        <>
          <Gradient id={id} size={size} />
          <circle cx={cx} cy={cx} r={r} className="stroke-foreground/8" strokeWidth={strokeWidth} />
          <circle
            cx={cx}
            cy={cx}
            r={r}
            className="ring-arc"
            stroke={`url(#${id})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
            style={{ "--ring-c": c } as React.CSSProperties}
          />
        </>
      }
    >
      {children}
    </RingShell>
  );
}

/** A ring split into countable steps (days of the week, doses of the day). */
function SegmentRing({
  segments,
  filled,
  size = 100,
  strokeWidth = 11,
  label,
  className,
  children,
}: RingBaseProps & { segments: number; filled: number }) {
  const id = useGradientId();
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const cx = size / 2;
  const unit = 100 / segments;
  // Round caps extend each arc by half a stroke at both ends, so widen the gap to match.
  const gap = ((strokeWidth + 7) / c) * 100;
  return (
    <RingShell
      size={size}
      label={label}
      className={className}
      svg={
        <>
          <Gradient id={id} size={size} />
          {Array.from({ length: segments }, (_, i) => (
            <circle
              key={i}
              cx={cx}
              cy={cx}
              r={r}
              pathLength={100}
              className={i < filled ? undefined : "stroke-foreground/8"}
              stroke={i < filled ? `url(#${id})` : undefined}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${Math.max(unit - gap, 0.5)} 100`}
              strokeDashoffset={-(i * unit + gap / 2)}
            />
          ))}
        </>
      }
    >
      {children}
    </RingShell>
  );
}

export { Ring, SegmentRing };
