import { Bell, DollarSign, Heart, Star, Target } from "lucide-react";
import { Category } from "../types";

export const categoryConfig: Record<
  Category,
  { icon: React.ElementType; color: string; bg: string; headerBg: string }
> = {
  Finance: {
    icon: DollarSign,
    color: "text-emerald-500",
    bg: "bg-emerald-500/15",
    headerBg: "bg-emerald-500/8",
  },
  Goals: {
    icon: Target,
    color: "text-violet-500",
    bg: "bg-violet-500/15",
    headerBg: "bg-violet-500/8",
  },
  Health: {
    icon: Heart,
    color: "text-rose-500",
    bg: "bg-rose-500/15",
    headerBg: "bg-rose-500/8",
  },
  Performance: {
    icon: Star,
    color: "text-amber-500",
    bg: "bg-amber-500/15",
    headerBg: "bg-amber-500/8",
  },
  Notifications: {
    icon: Bell,
    color: "text-blue-500",
    bg: "bg-blue-500/15",
    headerBg: "bg-blue-500/8",
  },
};
