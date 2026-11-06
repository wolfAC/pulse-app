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
    icon: <Zap className="h-5 w-5" aria-hidden="true" />,
    color: "bg-chart-3/10 text-chart-3 border-chart-3/20",
    iconColor: "text-chart-3",
  },
  {
    id: "health",
    title: "Improve My Health",
    description: "Log water, sleep, and calories",
    icon: <Heart className="h-5 w-5" aria-hidden="true" />,
    color: "bg-chart-5/10 text-chart-5 border-chart-5/20",
    iconColor: "text-chart-5",
  },
  {
    id: "performance",
    title: "Track My Work",
    description: "Review daily and weekly wins",
    icon: <TrendingUp className="h-5 w-5" aria-hidden="true" />,
    color: "bg-chart-2/10 text-chart-2 border-chart-2/20",
    iconColor: "text-chart-2",
  },
  {
    id: "learning",
    title: "Learn Something New",
    description: "Set milestones for new skills",
    icon: <BookOpen className="h-5 w-5" aria-hidden="true" />,
    color: "bg-chart-1/10 text-chart-1 border-chart-1/20",
    iconColor: "text-chart-1",
  },
  {
    id: "fitness",
    title: "Get Fit",
    description: "Log workouts and stay active",
    icon: <Dumbbell className="h-5 w-5" aria-hidden="true" />,
    color: "bg-chart-4/10 text-chart-4 border-chart-4/20",
    iconColor: "text-chart-4",
  },
  {
    id: "sleep",
    title: "Sleep Better",
    description: "Track sleep hours and quality",
    icon: <Moon className="h-5 w-5" aria-hidden="true" />,
    color: "bg-info/10 text-info border-info/20",
    iconColor: "text-info",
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
    icon: <Wallet aria-hidden="true" />,
    title: "Track spending",
    description: "See where your money goes",
  },
  {
    icon: <Target aria-hidden="true" />,
    title: "Hit your goals",
    description: "Targets, due dates, milestones",
  },
  {
    icon: <Zap aria-hidden="true" />,
    title: "Build habits",
    description: "Keep daily streaks alive",
  },
  {
    icon: <Heart aria-hidden="true" />,
    title: "Mind your health",
    description: "Sleep, water, and workouts",
  },
  {
    icon: <BarChart3 aria-hidden="true" />,
    title: "Review your weeks",
    description: "Rate days, spot patterns",
  },
  {
    icon: <PiggyBank aria-hidden="true" />,
    title: "Save for dreams",
    description: "Watch your savings grow",
  },
];

export const ONBOARDING_MESSAGES = {
  nameRequired: "Please enter your name",
  emailRequired: "Please enter your email",
  emailInvalid: "Please enter a valid email address",
  pinRequired: "PIN must be 6 digits",
  pinNumericOnly: "PIN must contain only numbers",
  welcomeTitle: "Welcome to Pulse",
  welcomeHeadline: "Your whole life,",
  welcomeHeadlineAccent: "one calm dashboard.",
  welcomeDesc: "Your personal dashboard for finance, health, and goals.",
  welcomeBanner: "Works offline · No account needed · Your data stays with you",
  profileTitle: "Create your profile",
  profileDesc:
    "This stays on your device — no sign-up, no server, no verification email.",
  profileEmailHint:
    "Used as a local profile ID — not an account. We never send emails or connect to the internet.",
  profileEmailDisabledHint:
    "Already linked to your local profile on this device — can't be changed here.",
  profilePinHint:
    "Acts as a screen lock when you step away. Stored only on this device.",
  financeTitle: "Your money basics",
  financeDesc: "Set your currency and, if you like, a few numbers to start from.",
  goalsTitle: "What do you want to improve?",
  goalsDesc:
    "Pick the areas that matter most to you. You can always change these later.",
  goalsSkipHint: "Select at least one, or skip to continue",
  goalsSelected: (count: number) =>
    `${count} area${count > 1 ? "s" : ""} selected`,
  finishTitle: "You're all set",
  finishDesc: (name: string) =>
    `Welcome, ${name || "friend"}! Your Pulse dashboard is ready.`,
  finishSetupLabel: "Your setup",
  finishPrivacyTitle: "Private by design",
  finishPrivacyDesc:
    "Everything is stored locally, works offline, and nobody can access it but you.",
} as const;
