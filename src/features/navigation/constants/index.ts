"use client";

import {
  BarChart3,
  Heart,
  PiggyBank,
  LayoutDashboard,
  Target,
  Settings,
  HelpCircle,
  Calendar,
  Repeat2,
  GraduationCap,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  icon: LucideIcon;
  href: string;
}

const ASSISTANT_HREF = "/assistant";

export const primaryNavItems: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/" },
  { label: "Goals", icon: Target, href: "/goals" },
  { label: "Learning", icon: GraduationCap, href: "/learning" },
  { label: "Habits", icon: Repeat2, href: "/habits" },
  {
    label: "Performance",
    icon: BarChart3,
    href: "/performance",
  },
  { label: "Health", icon: Heart, href: "/health" },
  { label: "Finance", href: "/finance", icon: PiggyBank },
  { label: "Events", icon: Calendar, href: "/events" },
  { label: "Assistant", href: "/assistant", icon: Sparkles },
];

export const secondaryNavItems: NavItem[] = [
  { label: "Settings", icon: Settings, href: "/settings" },
  { label: "Help", icon: HelpCircle, href: "/support" },
];

/**
 * Applies a saved custom nav order. Items missing from it (for example ones added in a later
 * release) are appended in their default position order, so a new item never disappears for
 * people who once reordered their nav.
 */
export function orderNavItems(savedOrder: string[] | null | undefined): NavItem[] {
  if (!savedOrder?.length) return primaryNavItems;
  const ordered = savedOrder
    .map((href) => primaryNavItems.find((item) => item.href === href))
    .filter((item): item is NavItem => item !== undefined);
  const missing = primaryNavItems.filter((item) => !savedOrder.includes(item.href));
  // The Assistant is pinned last whatever order was saved.
  const all = [...ordered, ...missing];
  return [...all.filter((item) => item.href !== ASSISTANT_HREF), ...all.filter((item) => item.href === ASSISTANT_HREF)];
}
