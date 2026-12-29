import {
  Bell, Briefcase, Calendar, CircleHelp, Crown, GraduationCap, Heart, House, Repeat2, Settings, Sparkles, Target, Wallet, type LucideIcon,
} from "lucide-react";

export type AreaId =
  | "home" | "finance" | "health" | "habits" | "goals" | "learning" | "performance" | "events"
  | "assistant" | "notifications" | "settings" | "support";

export interface Area {
  id: AreaId;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Has a big number on its plate. Without one the area's name takes that place. */
  lead: boolean;
}

export const AREAS: Area[] = [
  { id: "home", label: "Home", href: "/", icon: House, lead: true },
  { id: "goals", label: "Goals", href: "/goals", icon: Target, lead: true },
  { id: "learning", label: "Learning", href: "/learning", icon: GraduationCap, lead: true },
  { id: "habits", label: "Habits", href: "/habits", icon: Repeat2, lead: true },
  { id: "performance", label: "Work", href: "/performance", icon: Briefcase, lead: true },
  { id: "health", label: "Health", href: "/health", icon: Heart, lead: true },
  { id: "finance", label: "Finance", href: "/finance", icon: Wallet, lead: true },
  { id: "events", label: "Events", href: "/events", icon: Calendar, lead: true },
  { id: "assistant", label: "Assistant", href: "/assistant", icon: Sparkles, lead: false },
  { id: "notifications", label: "Alerts", href: "/notifications", icon: Bell, lead: false },
  { id: "settings", label: "Settings", href: "/settings", icon: Settings, lead: false },
  { id: "support", label: "Help", href: "/support", icon: CircleHelp, lead: false },
];

export const PREMIUM_ICON = Crown;

export function areaFor(pathname: string): Area {
  const section = `/${pathname.split("/")[1] ?? ""}`;
  return AREAS.find((a) => a.href === section) ?? AREAS[0];
}
