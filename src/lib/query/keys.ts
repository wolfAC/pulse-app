/** The only place query keys are built. Invalidate with a feature's `all` key. */
export const keys = {
  auth: {
    user: ["auth", "user"] as const,
  },
  prefs: ["prefs"] as const,
  /** Tray / launch-at-login state held by the desktop shell. */
  desktopBackground: ["desktop-background"] as const,
  /** Progress of the on-device model download. Not under "ai", so feature refetches never reset it. */
  aiDownload: ["ai-download"] as const,
  users: {
    all: ["users"] as const,
    list: ["users", "list"] as const,
    detail: (email: string) => ["users", "detail", email] as const,
  },
  goals: {
    all: ["goals"] as const,
    list: (email: string) => ["goals", "list", email] as const,
    detail: (id: string) => ["goals", "detail", id] as const,
    savings: (email: string) => ["goals", "savings", email] as const,
    savingsDetail: (id: string) => ["goals", "savingsDetail", id] as const,
  },
  learning: {
    all: ["learning"] as const,
    items: ["learning", "items"] as const,
    list: (email: string) => ["learning", "list", email] as const,
    detail: (id: string) => ["learning", "detail", id] as const,
    stats: (email: string) => ["learning", "stats", email] as const,
    plans: (email: string) => ["learning", "plans", email] as const,
    planDetail: (id: string) => ["learning", "plan", id] as const,
  },
  habits: {
    all: ["habits"] as const,
    list: (email: string) => ["habits", "list", email] as const,
    detail: (id: string) => ["habits", "detail", id] as const,
    stats: (email: string) => ["habits", "stats", email] as const,
    checkIns: (date: number) => ["habits", "checkIns", date] as const,
    weekCheckIns: (habitIds: string) => ["habits", "weekCheckIns", habitIds] as const,
  },
  events: {
    all: ["events"] as const,
    list: (email: string) => ["events", "list", email] as const,
    detail: (id: string) => ["events", "detail", id] as const,
  },
  performance: {
    all: ["performance"] as const,
    list: (email: string) => ["performance", "list", email] as const,
    detail: (id: string) => ["performance", "detail", id] as const,
    stats: (email: string) => ["performance", "stats", email] as const,
    work: (email: string) => ["performance", "work", email] as const,
  },
  health: {
    all: ["health"] as const,
    list: (email: string) => ["health", "list", email] as const,
    detail: (id: string) => ["health", "detail", id] as const,
    stats: (email: string) => ["health", "stats", email] as const,
  },
  finance: {
    all: ["finance"] as const,
    transactions: (email: string) => ["finance", "transactions", email] as const,
    transaction: (id: string) => ["finance", "transaction", id] as const,
    wallets: (email: string) => ["finance", "wallets", email] as const,
    budgets: (email: string) => ["finance", "budgets", email] as const,
    budget: (id: string) => ["finance", "budget", id] as const,
    stats: (email: string) => ["finance", "stats", email] as const,
    recurring: (email: string) => ["finance", "recurring", email] as const,
    loans: (email: string) => ["finance", "loans", email] as const,
    loanCandidates: (loanId: string) => ["finance", "loan-candidates", loanId] as const,
    debts: (email: string) => ["finance", "debts", email] as const,
    debtCandidates: (debtId: string, role: string) => ["finance", "debt-candidates", debtId, role] as const,
    /** Slim transaction rows the assistant's calculator reads; under `finance` so any finance write refreshes them. */
    calcRows: (email: string) => ["finance", "calc-rows", email] as const,
  },
  ai: {
    all: ["ai"] as const,
    memory: (email: string) => ["ai", "memory", email] as const,
    chats: (email: string) => ["ai", "chats", email] as const,
    focus: (email: string) => ["ai", "focus", email] as const,
    insights: (email: string) => ["ai", "insights", email] as const,
  },
  appUpdate: {
    state: ["app-update", "state"] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    list: (email: string) => ["notifications", "list", email] as const,
  },
  analytics: {
    all: ["analytics"] as const,
    summary: (email: string) => ["analytics", "summary", email] as const,
    entry: (id: string) => ["analytics", "entry", id] as const,
  },
  drive: {
    all: ["drive"] as const,
    status: (email: string) => ["drive", "status", email] as const,
  },
  premium: {
    all: ["premium"] as const,
    pricing: ["premium", "pricing"] as const,
  },
};

/** Every feature key rooted in local (Dexie) data — invalidated after sync/import/restore. */
export const localDataKeys = [
  keys.goals.all,
  keys.learning.all,
  keys.habits.all,
  keys.events.all,
  keys.performance.all,
  keys.health.all,
  keys.finance.all,
  keys.notifications.all,
  keys.analytics.all,
  keys.ai.all,
] as const;
