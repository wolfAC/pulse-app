export const CARD_BODY_CLASS = "flex flex-col flex-1 min-h-0";

import {
  BarChart3,
  BookOpen,
  Car,
  Dumbbell,
  Film,
  GraduationCap,
  Heart,
  HeartPulse,
  Moon,
  PiggyBank,
  Plane,
  ShoppingBag,
  Target,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
  Zap,
} from "lucide-react";

export const GOAL_PRESETS = [
  {
    id: "productivity",
    title: "Be More Productive",
    description: "Manage tasks and stay focused",
    example: 'e.g. "Did I finish my top 3 tasks today?"',
    icon: <Zap className="h-5 w-5" />,
    color: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  },
  {
    id: "health",
    title: "Improve My Health",
    description: "Log water, sleep, and calories",
    example: 'e.g. "Did I drink 2L of water today?"',
    icon: <Heart className="h-5 w-5" />,
    color: "bg-rose-500/10 text-rose-500 border-rose-500/20",
  },
  {
    id: "performance",
    title: "Track My Work",
    description: "Review daily and weekly wins",
    example: 'e.g. "How productive was this week?"',
    icon: <TrendingUp className="h-5 w-5" />,
    color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  },
  {
    id: "learning",
    title: "Learn Something New",
    description: "Set milestones for new skills",
    example: 'e.g. "Practice keyboard for 20 mins daily"',
    icon: <BookOpen className="h-5 w-5" />,
    color: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  },
  {
    id: "fitness",
    title: "Get Fit",
    description: "Log workouts and stay active",
    example: 'e.g. "Did I exercise today?"',
    icon: <Dumbbell className="h-5 w-5" />,
    color: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  },
  {
    id: "sleep",
    title: "Sleep Better",
    description: "Track sleep hours and quality",
    example: 'e.g. "Did I sleep 7+ hours last night?"',
    icon: <Moon className="h-5 w-5" />,
    color: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20",
  },
];

export const BUDGET_CATEGORIES = [
  {
    id: "food",
    label: "Food & Dining",
    icon: UtensilsCrossed,
  },
  {
    id: "transport",
    label: "Transportation",
    icon: Car,
  },
  {
    id: "shopping",
    label: "Shopping",
    icon: ShoppingBag,
  },
  {
    id: "entertainment",
    label: "Entertainment",
    icon: Film,
  },
  {
    id: "bills",
    label: "Bills & Utilities",
    icon: Zap,
  },
  {
    id: "healthcare",
    label: "Healthcare",
    icon: HeartPulse,
  },
  {
    id: "education",
    label: "Education",
    icon: GraduationCap,
  },
  {
    id: "travel",
    label: "Travel",
    icon: Plane,
  },
];

export const ONBOARDING_STEPS = [
  { id: 1, title: "Profile" },
  { id: 2, title: "Finance" },
  { id: 3, title: "Goals" },
  { id: 4, title: "Finish" },
];

export const ONBOARDING_FEATURES = [
  {
    icon: <Wallet className="h-5 w-5 text-emerald-500" />,
    iconBg: "bg-emerald-500/10",
    title: "Track your spending",
    description: "Log expenses and see where your money goes each month",
  },
  {
    icon: <Target className="h-5 w-5 text-primary" />,
    iconBg: "bg-primary/10",
    title: "Hit your goals",
    description: "Set targets with due dates and tick off milestones as you go",
  },
  {
    icon: <Zap className="h-5 w-5 text-amber-500" />,
    iconBg: "bg-amber-500/10",
    title: "Build daily habits",
    description:
      "Track streaks for things like reading, exercise, or hydration",
  },
  {
    icon: <Heart className="h-5 w-5 text-rose-500" />,
    iconBg: "bg-rose-500/10",
    title: "Monitor your health",
    description: "Log sleep, steps, water, and workouts in one place",
  },
  {
    icon: <BarChart3 className="h-5 w-5 text-violet-500" />,
    iconBg: "bg-violet-500/10",
    title: "Review your performance",
    description: "Rate your day or week and spot patterns over time",
  },
  {
    icon: <PiggyBank className="h-5 w-5 text-amber-500" />,
    iconBg: "bg-amber-500/10",
    title: "Save toward dreams",
    description: "Set savings targets and watch your progress grow",
  },
];

export const ONBOARDING_MESSAGES = {
  nameRequired: "Please enter your name",
  emailRequired: "Please enter your email",
  emailInvalid: "Please enter a valid email address",
  pinRequired: "PIN must be 6 digits",
  pinNumericOnly: "PIN must contain only numbers",
  welcomeTitle: "Welcome to Pulse",
  welcomeDesc: "Your personal dashboard for finance, health, and goals.",
  welcomeBanner: "Works offline · No account needed · Your data stays with you",
  welcomeIntro: "Here's what you can do with Pulse:",
  profileTitle: "Set Up Your Local Profile",
  profileDesc:
    "This stays on your device — no sign-up, no server, no verification email.",
  profileNameHint: "Shown on your dashboard to personalise the experience.",
  profileEmailHint:
    "Used as a local profile ID — not an account. We never send emails or connect to the internet.",
  profileEmailDisabledHint:
    "Already linked to your local profile on this device — can't be changed here.",
  profilePinHint:
    "Acts as a screen lock when you step away. Stored only on this device.",
  financeTitle: "Finance Setup",
  financeDesc: "Configure your currency, income, and budget categories.",
  goalsTitle: "What do you want to improve?",
  goalsDesc:
    "Pick the areas that matter most to you. You can always change these later.",
  goalsSkipHint: "Select at least one, or skip to continue",
  goalsSelected: (count: number) =>
    `${count} area${count > 1 ? "s" : ""} selected`,
  finishTitle: "You're All Set!",
  finishDesc: (name: string) =>
    `Welcome, ${name || "friend"}! Your Pulse dashboard is ready.`,
  finishSetupLabel: "Your setup",
  finishPrivacyTitle: "Private by design — your data never leaves this device",
  finishPrivacyDesc:
    "Pulse is built as a desktop app (Electron) and works offline as a PWA. We store everything locally so it works without internet, loads instantly, and you never need an account or subscription. There's no server — nobody can access your data but you.",
} as const;
