"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

const STEP = 5;
const Y_TICKS = [100, 75, 50, 25, 0];

export interface MetricChartItem {
  key: string;
  label: string;
  icon: React.ElementType;
  value: number;
}

interface MetricLineChartProps {
  items: MetricChartItem[];
  onChange: (key: string, value: number) => void;
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/**
 * Editable line/area chart: one point per metric on a 0–100 grid. Drag a
 * point (or tap a column) to set its score; each point is also a keyboard
 * slider (arrow keys step by 5, Home/End jump to 0/100).
 */
export function MetricLineChart({ items, onChange }: MetricLineChartProps) {
  const plotRef = React.useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);
  const n = items.length;

  const xPercent = (i: number) => ((i + 0.5) / n) * 100;

  const valueFromPointer = (clientY: number) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || rect.height === 0) return null;
    const ratio = 1 - (clientY - rect.top) / rect.height;
    return clamp(Math.round((ratio * 100) / STEP) * STEP);
  };

  const indexFromPointer = (clientX: number) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    const ratio = (clientX - rect.left) / rect.width;
    return Math.min(n - 1, Math.max(0, Math.floor(ratio * n)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const idx = indexFromPointer(e.clientX);
    const v = valueFromPointer(e.clientY);
    if (v === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveIndex(idx);
    onChange(items[idx].key, v);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeIndex === null) return;
    const v = valueFromPointer(e.clientY);
    if (v !== null) onChange(items[activeIndex].key, v);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setActiveIndex(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent, item: MetricChartItem) => {
    let next: number | null = null;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") next = item.value + STEP;
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") next = item.value - STEP;
    else if (e.key === "PageUp") next = item.value + STEP * 2;
    else if (e.key === "PageDown") next = item.value - STEP * 2;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 100;
    if (next === null) return;
    e.preventDefault();
    onChange(item.key, clamp(next));
  };

  const points = items.map((item, i) => `${xPercent(i)},${100 - item.value}`);
  const linePath = `M ${points.join(" L ")}`;
  const areaPath = `M ${xPercent(0)},100 L ${points.join(" L ")} L ${xPercent(n - 1)},100 Z`;

  return (
    <div className="rounded-xl bg-foreground/[0.04] py-4 pr-3 pl-2">
      <div className="flex gap-2">
        {/* Y axis */}
        <div
          aria-hidden="true"
          className="relative h-48 w-7 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground"
        >
          {Y_TICKS.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${100 - t}%` }}
            >
              {t}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          {/* Plot */}
          <div
            ref={plotRef}
            className="relative h-48 touch-none select-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            {Y_TICKS.map((t) => (
              <div
                key={t}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-dashed border-border/70"
                style={{ top: `${100 - t}%` }}
              />
            ))}

            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 size-full overflow-visible"
            >
              <defs>
                <linearGradient id="metric-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--primary)" stopOpacity="0.35" />
                  <stop offset="1" stopColor="var(--primary)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#metric-area)" />
              <path
                d={linePath}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {items.map((item, i) => (
              <div
                key={item.key}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${xPercent(i)}%`, top: `${100 - item.value}%` }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 text-xs font-semibold tabular-nums text-primary-emphasis"
                >
                  {item.value}%
                </span>
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label={`${item.label} score`}
                  aria-orientation="vertical"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={item.value}
                  aria-valuetext={`${item.value}%`}
                  onKeyDown={(e) => handleKeyDown(e, item)}
                  className={cn(
                    "size-4 cursor-grab rounded-full border-[3px] border-primary bg-white shadow-sm outline-none transition-shadow",
                    "focus-visible:ring-4 focus-visible:ring-ring/50",
                    activeIndex === i && "cursor-grabbing ring-4 ring-ring/40",
                  )}
                />
              </div>
            ))}
          </div>

          {/* X axis */}
          <div className="mt-2 flex">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.key}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                >
                  <Icon
                    className="size-3.5 text-primary-emphasis"
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap text-center text-[10px] font-medium tracking-tight text-foreground">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
