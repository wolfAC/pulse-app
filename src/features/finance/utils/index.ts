"use client";

import {
  Car,
  Gamepad2,
  Home,
  ShoppingBag,
  Stethoscope,
  Tag,
  Utensils,
  Zap,
} from "lucide-react";

/**
 * Currency formatter for INR
 */
export const fmt = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);

/**
 * Compact currency formatter for INR
 */
export const fmtCompact = (n: number) => {
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(1)}L`;
  if (n >= 1_000) return `₹${(n / 1_000).toFixed(0)}K`;
  return `₹${Math.round(n)}`;
};

/**
 * Returns date in YYYY-MM format for local time
 */
export const getLocalMonth = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

/**
 * Formats a date string to localized Indian format
 */
export const fmtDate = (d: string) => {
  const date = new Date(d);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${date.getFullYear()}`;
};

/**
 * Distributes a 0–100 progress value across 4 week buckets
 */
export function computeGoalWeeklyBars(
  goals: { currentAmount: number; targetAmount: number }[],
): {
  saved: number[];
  target: number[];
  completion: number[];
} {
  // Spread each goal's progress across weeks proportionally
  const savedW: [number, number, number, number] = [0, 0, 0, 0];
  const targetW: [number, number, number, number] = [0, 0, 0, 0];

  goals.forEach((g, i) => {
    const wk = Math.min(i, 3) as 0 | 1 | 2 | 3;
    savedW[wk] += g.currentAmount;
    targetW[wk] += g.targetAmount;
  });

  const maxSaved = Math.max(...savedW, 1);
  const maxTarget = Math.max(...targetW, 1);
  const completionRaw = savedW.map((v, i) =>
    targetW[i] > 0 ? Math.min(v / targetW[i], 1) : 0,
  );

  return {
    saved: savedW.map((v) => v / maxSaved),
    target: targetW.map((v) => v / maxTarget),
    completion: completionRaw,
  };
}

export function getCategoryIcon(category: string) {
  const cat = category.toLowerCase();
  if (
    cat.includes("food") ||
    cat.includes("dining") ||
    cat.includes("groceries")
  ) {
    return {
      icon: Utensils,
      color: "text-chart-3",
    };
  }
  if (cat.includes("rent") || cat.includes("housing") || cat.includes("home")) {
    return { icon: Home, color: "text-chart-1" };
  }
  if (
    cat.includes("transport") ||
    cat.includes("gas") ||
    cat.includes("car") ||
    cat.includes("travel")
  ) {
    return { icon: Car, color: "text-chart-4" };
  }
  if (
    cat.includes("entertainment") ||
    cat.includes("game") ||
    cat.includes("movie")
  ) {
    return {
      icon: Gamepad2,
      color: "text-chart-5",
    };
  }
  if (
    cat.includes("shopping") ||
    cat.includes("clothes") ||
    cat.includes("amazon")
  ) {
    return {
      icon: ShoppingBag,
      color: "text-warning",
    };
  }
  if (
    cat.includes("health") ||
    cat.includes("medicine") ||
    cat.includes("doctor")
  ) {
    return {
      icon: Stethoscope,
      color: "text-success",
    };
  }
  if (
    cat.includes("utility") ||
    cat.includes("electricity") ||
    cat.includes("water")
  ) {
    return { icon: Zap, color: "text-info" };
  }
  return { icon: Tag, color: "text-muted-foreground" };
}
