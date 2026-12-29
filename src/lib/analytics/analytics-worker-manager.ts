import { AnalyticsResult, FinanceAnalytics, HealthAnalytics, HabitsAnalytics, GoalsAnalytics, PerformanceAnalytics, LearningAnalytics } from "./types";
import { AIInsight, AnalyticsCache } from "@/db/types";
import { typedDb } from "@/db/dexie";
import { ReminderEngine } from "@/lib/notifications/reminder-engine";
import { Transaction, Budget, Category, HealthEntry, HealthWorkout, Goal, Review, Loan, RecurringTransaction, Debt } from "@/db/types";
import { prefsRepo } from "@/repositories/prefsRepo";
import { Habit, HabitCheckIn } from "@/features/habits/types";
import { generateId } from "@/lib/utils";

import { LearningItem } from "@/features/learning/types";

type WorkerRequest =
  | { type: "COMPUTE_ALL"; requestId: string; payload: {
      transactions: Transaction[];
      budgets: Budget[];
      categories: Category[];
      healthEntries: HealthEntry[];
      healthWorkouts: HealthWorkout[];
      habits: Habit[];
      habitCheckIns: HabitCheckIn[];
      goals: Goal[];
      reviews: Review[];
      learningItems: LearningItem[];
      loans?: Loan[];
      recurring?: RecurringTransaction[];
      debts?: Debt[];
      cashBalance?: { amount: number; asOf: string } | null;
    } }
  | { type: "GENERATE_INSIGHTS"; requestId: string; payload: { userEmail: string; stats: AnalyticsResult } };

type WorkerResponse =
  | { type: "RESULT"; requestId: string; payload: AnalyticsResult }
  | { type: "INSIGHTS_GENERATED"; requestId: string; payload: AIInsight[] }
  | { type: "ERROR"; requestId: string; payload: { error: string } }
  | { type: "COMPLETE"; requestId: string; payload: { session: string } };

class AnalyticsWorkerManager {
  private worker: Worker | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private pendingRequests = new Map<string, { resolve: (value: any) => void; reject: (reason?: any) => void; timeout: ReturnType<typeof setTimeout> }>();
  private refreshInFlight = new Map<string, Promise<AnalyticsResult>>();

  init() {
    if (this.worker) return;

    this.worker = new Worker(new URL("./analytics.worker.ts", import.meta.url), {
      type: "module",
    });

    this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const { type, requestId, payload } = e.data;
      const pending = this.pendingRequests.get(requestId);

      if (!pending) {
        console.warn(`[AnalyticsManager] Received response for unknown requestId: ${requestId}`);
        return;
      }

      clearTimeout(pending.timeout);
      this.pendingRequests.delete(requestId);

      switch (type) {
        case "RESULT":
        case "INSIGHTS_GENERATED":
        case "COMPLETE":
          pending.resolve(payload);
          break;
        case "ERROR":
          pending.reject(new Error(payload.error));
          break;
      }
    };
  }

  private async sendRequest<T>(type: WorkerRequest["type"], payload: unknown): Promise<T> {
    this.ensureInitialized();
    const requestId = generateId();

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        reject(new Error(`Analytics worker request ${type} timed out after 30s`));
      }, 30000);

      this.pendingRequests.set(requestId, { resolve, reject, timeout });

      this.worker?.postMessage({
        type,
        requestId,
        payload,
      });
    });
  }

  async refreshStats(userEmail: string): Promise<AnalyticsResult> {
    const inFlight = this.refreshInFlight.get(userEmail);
    if (inFlight) return inFlight;

    const promise = this._doRefreshStats(userEmail).finally(() => {
      this.refreshInFlight.delete(userEmail);
    });
    this.refreshInFlight.set(userEmail, promise);
    return promise;
  }

  private async _doRefreshStats(userEmail: string) {
    try {
      const [transactions, budgets, categories, healthEntries, healthWorkouts, habits, goals, reviews, learningItems, loans, recurring, debts, prefs] = await Promise.all([
        typedDb.transactions.where("userEmail").equals(userEmail).filter((t) => !t.deleted).toArray(),
        typedDb.budgets.where("userEmail").equals(userEmail).filter((b) => !b.deleted).toArray(),
        typedDb.categories.where("userEmail").equals(userEmail).toArray(),
        typedDb.healthEntries.where("userEmail").equals(userEmail).filter((e) => !e.deleted).toArray(),
        typedDb.healthWorkouts.where("userEmail").equals(userEmail).filter((w) => !w.deleted).toArray(),
        typedDb.habits.where("userEmail").equals(userEmail).filter((h) => !h.deleted).toArray(),
        typedDb.goals.where("userEmail").equals(userEmail).filter((g) => !g.deleted).toArray(),
        typedDb.reviews.where("userEmail").equals(userEmail).filter((r) => !r.deleted).toArray(),
        typedDb.learningItems.where("userEmail").equals(userEmail).filter((i) => !i.deleted).toArray(),
        typedDb.loans.where("userEmail").equals(userEmail).filter((l) => !l.deleted).toArray(),
        typedDb.recurringTransactions.where("userEmail").equals(userEmail).filter((r) => !r.deleted).toArray(),
        typedDb.debts.where("userEmail").equals(userEmail).filter((d) => !d.deleted).toArray(),
        prefsRepo.getPrefs(),
      ]);
      // A check-in carries no email of its own, it belongs to whoever owns the habit.
      const habitCheckIns = await typedDb.habitCheckIns
        .where("habitId")
        .anyOf(habits.map((h) => h.id))
        .filter((c) => !c.deleted)
        .toArray();

      const result = await this.sendRequest<AnalyticsResult>("COMPUTE_ALL", {
        transactions,
        budgets,
        categories,
        healthEntries,
        healthWorkouts,
        habits,
        habitCheckIns,
        goals,
        reviews,
        learningItems,
        loans,
        recurring,
        debts,
        cashBalance: prefs.cashBalance,
      });

      const now = Date.now();
      const cacheUpdates: AnalyticsCache[] = [
        { id: `fin_${userEmail}`, period: "monthly", data: result.finance, userEmail, windowStart: now - 30 * 24 * 60 * 60 * 1000, windowEnd: now, createdAt: now },
        { id: `hel_${userEmail}`, period: "daily", data: result.health, userEmail, windowStart: now - 7 * 24 * 60 * 60 * 1000, windowEnd: now, createdAt: now },
        { id: `hab_${userEmail}`, period: "daily", data: result.habits, userEmail, windowStart: now - 7 * 24 * 60 * 60 * 1000, windowEnd: now, createdAt: now },
        { id: `gol_${userEmail}`, period: "monthly", data: result.goals, userEmail, windowStart: now - 30 * 24 * 60 * 60 * 1000, windowEnd: now, createdAt: now },
        { id: `per_${userEmail}`, period: "monthly", data: result.performance, userEmail, windowStart: now - 30 * 24 * 60 * 60 * 1000, windowEnd: now, createdAt: now },
        { id: `lea_${userEmail}`, period: "monthly", data: result.learning, userEmail, windowStart: now - 30 * 24 * 60 * 60 * 1000, windowEnd: now, createdAt: now },
      ];

      await typedDb.analyticsCache.bulkPut(cacheUpdates);

      await this.generateInsights(userEmail);

      return result;
    } catch (error) {
      console.error(`[AnalyticsManager] Failed to refresh stats for ${userEmail}:`, error);
      throw error;
    }
  }

  async startSessions(userEmail: string) {
    return this.refreshStats(userEmail);
  }

  async generateInsights(userEmail: string) {
    try {
      const [finC, helC, habC, golC, perC, leaC] = await Promise.all([
        typedDb.analyticsCache.get(`fin_${userEmail}`),
        typedDb.analyticsCache.get(`hel_${userEmail}`),
        typedDb.analyticsCache.get(`hab_${userEmail}`),
        typedDb.analyticsCache.get(`gol_${userEmail}`),
        typedDb.analyticsCache.get(`per_${userEmail}`),
        typedDb.analyticsCache.get(`lea_${userEmail}`),
      ]);

      const stats: AnalyticsResult = {
        finance: finC?.data as FinanceAnalytics,
        health: helC?.data as HealthAnalytics,
        habits: habC?.data as HabitsAnalytics,
        goals: golC?.data as GoalsAnalytics,
        performance: perC?.data as PerformanceAnalytics,
        learning: leaC?.data as LearningAnalytics,
        updatedAt: Date.now(),
      };

      const insights = await this.sendRequest<AIInsight[]>("GENERATE_INSIGHTS", {
        userEmail,
        stats,
      });

      if (insights && insights.length > 0) {
        const previousInsights = await typedDb.aiInsightsCache.where("userEmail").equals(userEmail).toArray();
        const prevContent = new Set(previousInsights.map(i => i.content));

        for (const insight of insights) {
          if (!prevContent.has(insight.content) && insight.severity !== "low") {
            await ReminderEngine.triggerNotification({
              title: `Zenso Insight: ${insight.category}`,
              message: insight.content,
              category: insight.category,
              type: "insight",
              priority: insight.severity === "high" ? "high" : "medium",
              userEmail,
            });
          }
        }

        // Keep the AI-written rows (insightType "ai_narrative", "ai_focus"); only rule-based rows are replaced.
        await typedDb.aiInsightsCache
          .where("userEmail")
          .equals(userEmail)
          .filter((i) => !i.insightType.startsWith("ai_"))
          .delete();
        await typedDb.aiInsightsCache.bulkPut(insights);
      }

      return insights;
    } catch (error) {
      console.error(`[AnalyticsManager] Failed to generate insights for ${userEmail}:`, error);
      throw error;
    }
  }

  private ensureInitialized() {
    if (!this.worker) {
      this.init();
    }
  }

  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pendingRequests.clear();
  }
}

export const analyticsWorkerManager = new AnalyticsWorkerManager();
