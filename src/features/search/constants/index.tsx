import { Bell, Calendar, DollarSign, Heart, Settings, Star, Target, CheckCircle, GraduationCap, History } from "lucide-react";
import { Category } from "../types";

export const categoryConfig: Record<
  Category,
  { icon: React.ElementType; color: string; bg: string }
> = {
  Finance: {
    icon: DollarSign,
    color: "text-chart-2",
    bg: "bg-chart-2/15",
  },
  Goals: {
    icon: Target,
    color: "text-info",
    bg: "bg-info/15",
  },
  Health: {
    icon: Heart,
    color: "text-chart-5",
    bg: "bg-chart-5/15",
  },
  Performance: {
    icon: Star,
    color: "text-chart-1",
    bg: "bg-chart-1/15",
  },
  Notifications: {
    icon: Bell,
    color: "text-primary-emphasis",
    bg: "bg-primary/15",
  },
  Events: {
    icon: Calendar,
    color: "text-warning",
    bg: "bg-warning/15",
  },
  Habits: {
    icon: CheckCircle,
    color: "text-chart-3",
    bg: "bg-chart-3/15",
  },
  Learning: {
    icon: GraduationCap,
    color: "text-chart-4",
    bg: "bg-chart-4/15",
  },
  Settings: {
    icon: Settings,
    color: "text-muted-foreground",
    bg: "bg-foreground/15",
  },
  History: {
    icon: History,
    color: "text-muted-foreground",
    bg: "bg-foreground/15",
  },
};
