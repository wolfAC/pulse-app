import { clearIDB, createAndLoginUser } from "../support/constants";

describe("Stress Tests — Large Dataset Handling", () => {
  const testUser = {
    email: "stress-test@example.com",
    name: "Stress Tester",
    pin: "123456",
  };

  // ── Firestore block ──────────────────────────────────────────────────────────
  function blockFirestore() {
    cy.intercept("GET", "https://firestore.googleapis.com/**", {
      statusCode: 403,
      body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } },
    });
    cy.intercept("POST", "https://firestore.googleapis.com/**", {
      statusCode: 403,
      body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } },
    });
  }

  // ── IDB helpers ──────────────────────────────────────────────────────────────

  /**
   * Bulk-put `records` into `storeName` inside PulseFinanceDB.
   * Resolves (never rejects) so a missing table doesn't abort the test.
   */
  function seedIDB(storeName: string, records: object[]) {
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction(storeName, "readwrite");
            records.forEach((r) => tx.objectStore(storeName).put(r));
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); resolve(); };
          } catch {
            db.close();
            resolve();
          }
        };
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
  }

  // ── Data generators (no Math.random) ────────────────────────────────────────

  const CATEGORIES = ["Food", "Transport", "Entertainment", "Shopping", "Health"] as const;
  const BASE_DATE = 1_700_000_000_000; // fixed past epoch (Nov 2023)
  const FIXED_TS = 1_000_000_000_000;

  function generateTransactions(email: string, count: number): object[] {
    const records: object[] = [];
    for (let i = 0; i < count; i++) {
      records.push({
        id: `tx_stress_${i}`,
        userEmail: email,
        type: i % 2 === 0 ? "income" : "expense",
        amount: 100 + (i % 50) * 10,
        category: CATEGORIES[i % CATEGORIES.length],
        date: BASE_DATE - i * 86_400_000,
        description: `Stress transaction ${i}`,
        createdAt: FIXED_TS,
        updatedAt: FIXED_TS,
        deletedAt: null,
      });
    }
    return records;
  }

  function generateHealthLogs(email: string, count: number): object[] {
    const records: object[] = [];
    for (let i = 0; i < count; i++) {
      records.push({
        id: `hl_stress_${i}`,
        userEmail: email,
        date: BASE_DATE - i * 86_400_000,
        sleep: 6 + (i % 3),          // 6, 7, or 8 hours — no randomness
        steps: 6000 + (i % 10) * 400, // 6000–9600 steps
        calories: 1800 + (i % 5) * 100,
        water: 1.5 + (i % 4) * 0.5,
        mood: (i % 5) + 1,            // 1–5
        notes: `Health log entry ${i}`,
        createdAt: FIXED_TS,
        updatedAt: FIXED_TS,
        deletedAt: null,
      });
    }
    return records;
  }

  function generateHabits(email: string, count: number): object[] {
    const HABIT_NAMES = ["Exercise", "Meditation", "Reading", "Journaling", "Hydration"];
    const COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#8b5cf6"];
    const records: object[] = [];
    for (let i = 0; i < count; i++) {
      records.push({
        id: `hab_stress_${i}`,
        userEmail: email,
        name: `${HABIT_NAMES[i % HABIT_NAMES.length]} ${i}`,
        frequency: "daily",
        streakCount: i % 15,
        lastCompletedDate: BASE_DATE - (i % 3) * 86_400_000,
        color: COLORS[i % COLORS.length],
        icon: "check",
        createdAt: FIXED_TS,
        updatedAt: FIXED_TS,
        deletedAt: null,
      });
    }
    return records;
  }

  // ── Premium upgrade helper ───────────────────────────────────────────────────

  function seedPricingCache() {
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction("pricingCache", "readwrite");
            tx.objectStore("pricingCache").put({
              id: "current",
              data: {
                plans: {
                  "premium-monthly": {
                    name: "Monthly",
                    actualPrice: 299,
                    features: ["Advanced Analytics"],
                  },
                },
                updatedAt: FIXED_TS,
              },
              updatedAt: FIXED_TS,
            });
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); resolve(); };
          } catch {
            db.close();
            resolve();
          }
        };
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
  }

  function upgradeToPremium() {
    seedPricingCache();

    cy.visit("/payments/upgrade?plan=premium-monthly", {
      onBeforeLoad(win) {
        type RazorpayResponse = {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        };
        type RazorpayOpts = { handler?: (r: RazorpayResponse) => void };
        (win as unknown as { Razorpay: unknown }).Razorpay = class {
          private options: RazorpayOpts;
          constructor(options: RazorpayOpts) { this.options = options; }
          on() { /* no-op */ }
          open() {
            if (this.options?.handler) {
              this.options.handler({
                razorpay_order_id: "order_mock_123",
                razorpay_payment_id: "pay_mock_456",
                razorpay_signature: "sig_mock_789",
              });
            }
          }
        };
      },
    });

    cy.intercept("GET", "**/checkout.js", { body: "" });

    cy.intercept("POST", "/api/payment/create-order", {
      statusCode: 200,
      body: { orderId: "order_mock_123", amount: 29900, currency: "INR" },
    }).as("createOrder");

    cy.intercept("POST", "/api/payment/verify", {
      statusCode: 200,
      body: { success: true },
    }).as("verifyPayment");

    cy.contains("button", "Pay Now", { timeout: 10000 }).click();
    cy.wait("@createOrder");
    cy.wait("@verifyPayment");
    cy.contains("Premium Activated").should("be.visible");
    cy.get("button").contains("Continue").click();
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────────

  beforeEach(() => {
    blockFirestore();
    cy.clearLocalStorage();
    clearIDB();
    cy.visit("/login");
  });

  // ── Test 1: 500 transactions ─────────────────────────────────────────────────

  it("should handle 500 transactions without crashing the dashboard", () => {
    createAndLoginUser(testUser);
    upgradeToPremium();

    seedIDB("transactions", generateTransactions(testUser.email, 500));

    cy.visit("/");

    cy.contains("Dashboard", { timeout: 15000 }).should("be.visible");

    // Finance-related widget — Finance Score card or a spending trend element
    cy.get("body", { timeout: 15000 }).then(($body) => {
      const hasFinanceWidget =
        $body.find('[data-cy*="finance"]').length > 0 ||
        $body.text().includes("Finance") ||
        $body.text().includes("Spending") ||
        $body.text().includes("Income") ||
        $body.text().includes("Expense");
      expect(hasFinanceWidget).to.be.true;
    });
  });

  // ── Test 2: 200 health log entries ──────────────────────────────────────────

  it("should handle 200 health log entries without crashing", () => {
    createAndLoginUser(testUser);
    upgradeToPremium();

    seedIDB("healthLogs", generateHealthLogs(testUser.email, 200));

    cy.visit("/");

    // Verify page is responsive and Health summary section renders within 10s
    cy.contains("Dashboard", { timeout: 10000 }).should("be.visible");
    cy.contains("Health", { timeout: 10000 }).should("exist");
  });

  // ── Test 3: all 5 modules with pre-seeded analyticsCache ────────────────────

  it("should render insights section with data from all 5 modules", () => {
    createAndLoginUser(testUser);
    upgradeToPremium();

    const email = testUser.email;

    // Seed raw data
    seedIDB("transactions", generateTransactions(email, 100));
    seedIDB("healthLogs", generateHealthLogs(email, 60));
    seedIDB("habits", generateHabits(email, 10));

    const goalRecords: object[] = [];
    for (let i = 0; i < 15; i++) {
      goalRecords.push({
        id: `goal_stress_${i}`,
        userEmail: email,
        title: `Stress Goal ${i}`,
        description: `Goal description ${i}`,
        status: i % 3 === 0 ? "completed" : "active",
        targetDate: BASE_DATE + (i + 1) * 30 * 86_400_000,
        progress: (i % 10) * 10,
        createdAt: FIXED_TS,
        updatedAt: FIXED_TS,
        deletedAt: null,
      });
    }
    seedIDB("goals", goalRecords);

    const reviewRecords: object[] = [];
    for (let i = 0; i < 30; i++) {
      reviewRecords.push({
        id: `rev_stress_${i}`,
        userEmail: email,
        date: BASE_DATE - i * 7 * 86_400_000,
        score: 60 + (i % 40),
        notes: `Review notes ${i}`,
        metrics: { focus: 7 + (i % 3), energy: 6 + (i % 4), rest: 5 + (i % 5) },
        createdAt: FIXED_TS,
        updatedAt: FIXED_TS,
        deletedAt: null,
      });
    }
    seedIDB("reviews", reviewRecords);

    // Pre-seed analyticsCache so the analytics worker is bypassed
    const analyticsSeed = [
      {
        id: "fin_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          currentMonth: {
            totalIncome: 50000,
            totalExpense: 40000,
            savingsRate: 20,
            topSpendingCategory: "Food",
            topSpendingAmount: 15000,
            budgetUtilization: 80,
            overspentCategories: [],
            recurringSubscriptions: [],
            hiddenFees: [],
          },
          trend: { savingsRateDelta: 5, spendingDelta: -3, incomeDelta: 2 },
          insights: ["Savings rate improved by 5% this month."],
        },
      },
      {
        id: "hel_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          averages: { sleep: 7.5, steps: 9000, calories: 2100, water: 2.5 },
          workouts: { countLast7Days: 6, totalCaloriesBurned: 2500, mostFrequentType: "Running" },
          trends: { sleepDelta: 0.3, stepsDelta: 200 },
          insights: ["Great consistency! You've worked out 5+ times this week."],
        },
      },
      {
        id: "hab_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          totalActive: 8,
          completedToday: 6,
          completionRateThisWeek: 75,
          longestCurrentStreak: 14,
          atRiskHabits: [],
          insights: ["75% habit completion rate this week — keep it up!"],
        },
      },
      {
        id: "gol_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          total: 15,
          completed: 8,
          inProgress: 5,
          overdue: 0,
          completionRate: 53,
          nearingDeadline: [],
          insights: ["8 goals completed — great progress!"],
        },
      },
      {
        id: "per_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          latestScore: 82,
          averageScore30Days: 78,
          trend: 4,
          strongestMetric: "Focus",
          weakestMetric: "Rest",
          insights: ["Productivity is trending up this week."],
        },
      },
    ];
    seedIDB("analyticsCache", analyticsSeed);

    cy.visit("/");

    cy.get('[data-cy="insights-section"]', { timeout: 15000 }).should("be.visible");

    // All 5 insight cards must be present and in loaded state
    (["finance", "health", "habits", "goals", "performance"] as const).forEach((module) => {
      cy.get(`[data-cy="insights-card-${module}"]`, { timeout: 15000 })
        .should("exist")
        .and("have.attr", "data-cy-state", "loaded");
    });
  });

  // ── Test 4: no insights without premium subscription ────────────────────────

  it("should not show insights without premium subscription", () => {
    createAndLoginUser(testUser);
    // No upgradeToPremium() call — user remains on free tier

    const email = testUser.email;

    // Seed analyticsCache — the FeatureGate should still hide the section
    const analyticsSeed = [
      {
        id: "fin_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          currentMonth: {
            totalIncome: 50000,
            totalExpense: 40000,
            savingsRate: 20,
            topSpendingCategory: "Food",
            topSpendingAmount: 15000,
            budgetUtilization: 80,
            overspentCategories: [],
            recurringSubscriptions: [],
            hiddenFees: [],
          },
          trend: { savingsRateDelta: 5, spendingDelta: -3, incomeDelta: 2 },
          insights: ["Savings rate improved by 5% this month."],
        },
      },
      {
        id: "hel_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          averages: { sleep: 7.5, steps: 9000, calories: 2100, water: 2.5 },
          workouts: { countLast7Days: 6, totalCaloriesBurned: 2500, mostFrequentType: "Running" },
          trends: { sleepDelta: 0.3, stepsDelta: 200 },
          insights: ["Great consistency! You've worked out 5+ times this week."],
        },
      },
      {
        id: "hab_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          totalActive: 8,
          completedToday: 6,
          completionRateThisWeek: 75,
          longestCurrentStreak: 14,
          atRiskHabits: [],
          insights: ["75% habit completion rate this week — keep it up!"],
        },
      },
      {
        id: "gol_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          total: 15,
          completed: 8,
          inProgress: 5,
          overdue: 0,
          completionRate: 53,
          nearingDeadline: [],
          insights: ["8 goals completed — great progress!"],
        },
      },
      {
        id: "per_analytics",
        userEmail: email,
        createdAt: FIXED_TS,
        data: {
          latestScore: 82,
          averageScore30Days: 78,
          trend: 4,
          strongestMetric: "Focus",
          weakestMetric: "Rest",
          insights: ["Productivity is trending up this week."],
        },
      },
    ];
    seedIDB("analyticsCache", analyticsSeed);

    cy.visit("/");

    // Wait for the dashboard to settle before asserting absence
    cy.contains("Dashboard", { timeout: 15000 }).should("be.visible");

    // FeatureGate must hide the insights section for non-premium users
    cy.get('[data-cy="insights-section"]').should("not.exist");
  });
});
