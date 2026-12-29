import {
  Bell, Briefcase, Calendar, CircleHelp, Crown, GraduationCap, Heart, House, Repeat2, Settings, Sparkles, Target, Wallet, type LucideIcon,
} from "lucide-react";

export type AreaId =
  | "home" | "finance" | "health" | "habits" | "goals" | "learning" | "performance" | "events"
  | "assistant" | "notifications" | "settings" | "support";

/** Colour of the upper plate. Navy and pale trade places in dark mode. */
export type PlateTone = "navy" | "blue" | "pale";

export interface Area {
  id: AreaId;
  label: string;
  href: string;
  icon: LucideIcon;
  tone: PlateTone;
  /** Has a big number on its plate. Without one the area's name takes that place. */
  lead: boolean;
}

export const AREAS: Area[] = [
  { id: "home", label: "Home", href: "/", icon: House, tone: "navy", lead: true },
  { id: "goals", label: "Goals", href: "/goals", icon: Target, tone: "navy", lead: true },
  { id: "learning", label: "Learning", href: "/learning", icon: GraduationCap, tone: "pale", lead: true },
  { id: "habits", label: "Habits", href: "/habits", icon: Repeat2, tone: "blue", lead: true },
  { id: "performance", label: "Work", href: "/performance", icon: Briefcase, tone: "blue", lead: true },
  { id: "health", label: "Health", href: "/health", icon: Heart, tone: "pale", lead: true },
  { id: "finance", label: "Finance", href: "/finance", icon: Wallet, tone: "blue", lead: true },
  { id: "events", label: "Events", href: "/events", icon: Calendar, tone: "navy", lead: true },
  { id: "assistant", label: "Assistant", href: "/assistant", icon: Sparkles, tone: "pale", lead: false },
  { id: "notifications", label: "Alerts", href: "/notifications", icon: Bell, tone: "navy", lead: false },
  { id: "settings", label: "Settings", href: "/settings", icon: Settings, tone: "navy", lead: false },
  { id: "support", label: "Help", href: "/support", icon: CircleHelp, tone: "navy", lead: false },
];

export const PREMIUM_ICON = Crown;

/** Full class names, so that Tailwind finds them. */
export const TONE_CLASS: Record<PlateTone, string> = {
  navy: "on-navy dark:on-pale",
  blue: "on-blue",
  pale: "on-pale dark:on-navy",
};
/** The same for parts that lie on the plate only on phones. */
export const PHONE_TONE_CLASS: Record<PlateTone, string> = {
  navy: "max-md:on-navy max-md:dark:on-pale",
  blue: "max-md:on-blue",
  pale: "max-md:on-pale max-md:dark:on-navy",
};

export function areaFor(pathname: string): Area {
  const section = `/${pathname.split("/")[1] ?? ""}`;
  return AREAS.find((a) => a.href === section) ?? AREAS[0];
}
