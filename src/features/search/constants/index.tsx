import { Bell, Calendar, CircleCheck, GraduationCap, Heart, History, Settings, Star, Target, Wallet, type LucideIcon } from "lucide-react";
import { Category } from "../types";

export const categoryIcons: Record<Category, LucideIcon> = {
  Finance: Wallet,
  Goals: Target,
  Health: Heart,
  Performance: Star,
  Notifications: Bell,
  Events: Calendar,
  Habits: CircleCheck,
  Learning: GraduationCap,
  Settings,
  History,
};
