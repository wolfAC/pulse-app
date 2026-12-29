import { BookOpen, Dumbbell, Heart, Moon, TrendingUp, Zap } from "lucide-react";

/** The questions of register, in order. Each is a screen of its own. */
export const ONBOARDING_STEPS = ["name", "email", "pin", "income", "savings", "goals", "done"] as const;

export const PIN_LENGTH = 6;

export const GOAL_PRESETS = [
  { id: "productivity", title: "Be more productive", icon: Zap },
  { id: "health", title: "Improve my health", icon: Heart },
  { id: "performance", title: "Track my work", icon: TrendingUp },
  { id: "learning", title: "Learn something new", icon: BookOpen },
  { id: "fitness", title: "Get fit", icon: Dumbbell },
  { id: "sleep", title: "Sleep better", icon: Moon },
];

export const ONBOARDING_MESSAGES = {
  nameTitle: "What should we call you?",
  nameHint: "How we'll greet you.",
  namePlaceholder: "Your name",
  nameRequired: "Enter your name.",
  nameShort: "At least 2 letters.",
  emailTitle: "What's your email?",
  emailHint: "Names your profile.",
  emailPlaceholder: "you@example.com",
  emailRequired: "Enter your email.",
  emailInvalid: "Not a valid email.",
  pinLabel: "6-digit PIN",
  pinHint: "Stays on this device.",
  pinRequired: "PIN must be 6 digits",
  incomeTitle: "What comes in each month?",
  incomeHint: "You can skip this.",
  currency: "Currency",
  savingsTitle: (income: string) => `Drag the cut to split ${income}`,
  savingsLabel: "Savings each month",
  toSpend: "to spend",
  toSave: "to save each month",
  goalsTitle: "What do you want to improve?",
  goalsHint: "Change it any time.",
  doneTitle: (name: string) => `You're all set, ${name}`,
  donePrivacy: "Everything stays on this device.",
  continue: "Continue",
  skip: "Skip",
  start: "Get started",
  saving: "Setting up...",
} as const;

/** What an answer must be before register moves on: `true`, or the message to show. */
export const ONBOARDING_CHECKS = {
  name: (value: string): string | true => {
    const name = value.trim();
    if (!name) return ONBOARDING_MESSAGES.nameRequired;
    return name.length >= 2 || ONBOARDING_MESSAGES.nameShort;
  },
  email: (value: string): string | true => {
    const email = value.trim();
    if (!email) return ONBOARDING_MESSAGES.emailRequired;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || ONBOARDING_MESSAGES.emailInvalid;
  },
  pin: (value: string): string | true =>
    (value.length === PIN_LENGTH && /^\d+$/.test(value)) || ONBOARDING_MESSAGES.pinRequired,
};
