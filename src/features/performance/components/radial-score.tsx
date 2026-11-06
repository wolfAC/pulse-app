"use client";
import { cn } from "@/lib/utils";
import { RadialScoreProps } from "../types";

export function RadialScore({
  score,
  size = "md",
  showLabel = true,
  className,
  color,
}: RadialScoreProps) {
  const sizeConfig = {
    sm: { width: 48, stroke: 4, fontSize: "text-xs" },
    md: { width: 64, stroke: 5, fontSize: "text-sm" },
    lg: { width: 80, stroke: 6, fontSize: "text-lg" },
  };

  const config = sizeConfig[size];
  const radius = (config.width - config.stroke) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (score / 100) * circumference;

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-success stroke-success";
    if (score >= 60) return "text-primary stroke-primary";
    if (score >= 40) return "text-warning stroke-warning";
    return "text-destructive stroke-destructive";
  };

  const resolvedColor = color ?? getScoreColor(score);
  const textColor = resolvedColor.split(" ")[0]; // e.g. "text-success"

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center",
        className,
      )}
    >
      <svg
        width={config.width}
        height={config.width}
        className="transform -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={config.width / 2}
          cy={config.width / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={config.stroke}
        />
        <circle
          cx={config.width / 2}
          cy={config.width / 2}
          r={radius}
          fill="none"
          strokeWidth={config.stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn("transition-[stroke-dashoffset] duration-500 ease-ios", resolvedColor)}
        />
      </svg>
      {showLabel && (
        <span
          className={cn("absolute font-semibold tabular-nums tracking-tight", config.fontSize, textColor)}
        >
          {score}
        </span>
      )}
    </div>
  );
}
