import React from "react";
import { User, Briefcase, Wallet, Heart, Zap } from "lucide-react";
import { EventCategory, EventImpactLevel } from "../types";

export const EVENT_CATEGORIES: { label: string; value: EventCategory; icon: React.ReactNode; color: string }[] = [
  { label: "Personal", value: "personal", icon: <User className="size-4" />, color: "bg-blue-500" },
  { label: "Career", value: "career", icon: <Briefcase className="size-4" />, color: "bg-purple-500" },
  { label: "Finance", value: "finance", icon: <Wallet className="size-4" />, color: "bg-emerald-500" },
  { label: "Health", value: "health", icon: <Heart className="size-4" />, color: "bg-rose-500" },
  { label: "Productivity", value: "productivity", icon: <Zap className="size-4" />, color: "bg-amber-500" },
];

export const IMPACT_LEVELS: { label: string; value: EventImpactLevel }[] = [
  { label: "Low", value: 1 },
  { label: "Minor", value: 2 },
  { label: "Moderate", value: 3 },
  { label: "Significant", value: 4 },
  { label: "Critical", value: 5 },
];

// Severity-based color coding for the Impact Level badge, mirroring the
// muted/warning/destructive progression used by goals' priorityConfig.
export const IMPACT_LEVEL_CONFIG: Record<EventImpactLevel, { label: string; className: string }> = {
  1: { label: "Low", className: "bg-muted text-muted-foreground" },
  2: { label: "Minor", className: "bg-chart-2/20 text-chart-2" },
  3: { label: "Moderate", className: "bg-chart-3/20 text-chart-3" },
  4: { label: "Significant", className: "bg-chart-5/20 text-chart-5" },
  5: { label: "Critical", className: "bg-destructive/20 text-destructive" },
};
