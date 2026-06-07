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
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  icon: LucideIcon;
  href: string;
}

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
];

export const secondaryNavItems: NavItem[] = [
  { label: "Settings", icon: Settings, href: "/settings" },
  { label: "Help", icon: HelpCircle, href: "/support" },
];
