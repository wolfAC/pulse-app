describe("AI Insights Dashboard Section", () => {
  const testUser = {
    email: "insights-test@example.com",
    name: "Insights Tester",
    pin: "123456",
  };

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
                  "premium-monthly": { name: "Monthly", actualPrice: 299, features: ["Advanced Analytics"] },
                },
                updatedAt: 1_000_000_000_000,
              },
              updatedAt: 1_000_000_000_000,
            });
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); resolve(); };
          } catch { db.close(); resolve(); }
        };
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
  }

  function createUser() {
    cy.visit("/onboarding");
    cy.get('[data-cy="onboarding-name-input"]').type(testUser.name);
    cy.get('[data-cy="onboarding-email-input"]').type(testUser.email);
    cy.get('[data-cy="onboarding-pin-input"]').type(testUser.pin);
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.url().should("eq", Cypress.config().baseUrl + "/");
  }

  function upgradeToPremium() {
    seedPricingCache();
    cy.visit("/payments/upgrade?plan=premium-monthly", {
      onBeforeLoad(win) {
        type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
        type RazorpayOpts = { handler?: (r: RazorpayResponse) => void };
        (win as unknown as { Razorpay: unknown }).Razorpay = class {
          private options: RazorpayOpts;
          constructor(options: RazorpayOpts) { this.options = options; }
          on() {}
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

  function seedAnalyticsCache(entries: Array<{ id: string; userEmail: string; data: unknown; createdAt: number }>) {
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction("analyticsCache", "readwrite");
            entries.forEach((e) => tx.objectStore("analyticsCache").put(e));
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); resolve(); };
          } catch { db.close(); resolve(); }
        };
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
  }

  beforeEach(() => {
    blockFirestore();
    cy.clearLocalStorage();
    cy.visit("/login");
  });

  it("should show loading skeleton while analytics compute", () => {
    createUser();
    upgradeToPremium();

    // Visit dashboard WITHOUT seeding analyticsCache — useAnalytics queries IDB
    // and finds nothing, so cards remain in loading state until data arrives
    // (which never does in this test).
    cy.visit("/");
    cy.get('[data-cy="insights-section"]', { timeout: 10000 }).should("exist");
    // At least one card should be in loading state (no analyticsCache entries seeded)
    cy.get('[data-cy^="insights-card-"]')
      .first()
      .should("have.attr", "data-cy-state", "loading");
  });

  it("should show empty state when no analytics data", () => {
    createUser();
    upgradeToPremium();

    // Seed all 5 modules with empty insights arrays so cards transition out of
    // loading but have nothing to display.
    const emptyEntries = [
      { id: "fin_analytics", userEmail: testUser.email, createdAt: 1_000_000_000_000, data: { currentMonth: { totalIncome: 5000, totalExpense: 3000, savingsRate: 40, topSpendingCategory: "Food", topSpendingAmount: 1000, budgetUtilization: 60, overspentCategories: [], recurringSubscriptions: [], hiddenFees: [] }, trend: { savingsRateDelta: 0, spendingDelta: 0, incomeDelta: 0 }, insights: [] } },
      { id: "hel_analytics", userEmail: testUser.email, createdAt: 1_000_000_000_000, data: { averages: { sleep: 7, steps: 8000, calories: 2000, water: 2 }, workouts: { countLast7Days: 3, totalCaloriesBurned: 900, mostFrequentType: "Walking" }, trends: { sleepDelta: 0, stepsDelta: 0 }, insights: [] } },
      { id: "hab_analytics", userEmail: testUser.email, createdAt: 1_000_000_000_000, data: { totalActive: 3, completedToday: 2, completionRateThisWeek: 66, longestCurrentStreak: 5, atRiskHabits: [], insights: [] } },
      { id: "gol_analytics", userEmail: testUser.email, createdAt: 1_000_000_000_000, data: { total: 5, completed: 2, inProgress: 3, overdue: 0, completionRate: 40, nearingDeadline: [], insights: [] } },
      { id: "per_analytics", userEmail: testUser.email, createdAt: 1_000_000_000_000, data: { latestScore: 75, averageScore30Days: 72, trend: 3, strongestMetric: "Focus", weakestMetric: "Energy", insights: [] } },
    ];

    seedAnalyticsCache(emptyEntries);
    cy.visit("/");
    cy.get('[data-cy="insights-section"]', { timeout: 10000 }).should("exist");

    // All 5 cards should show the empty state with the placeholder text
    const modules = ["finance", "health", "habits", "goals", "performance"] as const;
    for (const mod of modules) {
      cy.get(`[data-cy="insights-card-${mod}"]`, { timeout: 10000 })
        .should("have.attr", "data-cy-state", "empty")
        .and("contain.text", "Not enough data yet");
    }
  });

  it("should show warning insights with amber dots", () => {
    createUser();
    upgradeToPremium();

    const warningInsights = [
      {
        id: "fin_analytics",
        userEmail: testUser.email,
        createdAt: 1_000_000_000_000,
        data: {
          currentMonth: { totalIncome: 5000, totalExpense: 6500, savingsRate: -30, topSpendingCategory: "Food", topSpendingAmount: 2000, budgetUtilization: 130, overspentCategories: ["Food"], recurringSubscriptions: [], hiddenFees: [] },
          trend: { savingsRateDelta: -10, spendingDelta: 20, incomeDelta: 0 },
          insights: ["Monthly spending exceeds income. Consider adjusting budget."],
        },
      },
      {
        id: "gol_analytics",
        userEmail: testUser.email,
        createdAt: 1_000_000_000_000,
        data: {
          total: 10, completed: 4, inProgress: 4, overdue: 2, completionRate: 40, nearingDeadline: [],
          insights: ["2 goals are overdue. Re-prioritize your focus."],
        },
      },
    ];

    seedAnalyticsCache(warningInsights);
    cy.visit("/");

    // Finance card: warning dot must be present
    cy.get('[data-cy="insights-card-finance"]', { timeout: 10000 })
      .should("have.attr", "data-cy-state", "loaded")
      .within(() => {
        cy.get('[data-cy="insight-dot"][data-cy-warning="true"]').should("exist");
      });

    // Goals card: "overdue" triggers warning dot
    cy.get('[data-cy="insights-card-goals"]', { timeout: 10000 })
      .should("have.attr", "data-cy-state", "loaded")
      .within(() => {
        cy.get('[data-cy="insight-dot"][data-cy-warning="true"]').should("exist");
      });
  });

  it("should show positive insights with green dots", () => {
    createUser();
    upgradeToPremium();

    const positiveInsights = [
      {
        id: "hel_analytics",
        userEmail: testUser.email,
        createdAt: 1_000_000_000_000,
        data: {
          averages: { sleep: 7.5, steps: 9000, calories: 2100, water: 2.5 },
          workouts: { countLast7Days: 6, totalCaloriesBurned: 2500, mostFrequentType: "Running" },
          trends: { sleepDelta: 0.3, stepsDelta: 200 },
          insights: ["Great consistency! You've worked out 5+ times this week."],
        },
      },
      {
        id: "per_analytics",
        userEmail: testUser.email,
        createdAt: 1_000_000_000_000,
        data: {
          latestScore: 85, averageScore30Days: 80, trend: 5, strongestMetric: "Focus", weakestMetric: "Rest",
          insights: ["Productivity is trending up this week."],
        },
      },
    ];

    seedAnalyticsCache(positiveInsights);
    cy.visit("/");

    // Health card: green dot present, no amber dot
    cy.get('[data-cy="insights-card-health"]', { timeout: 10000 })
      .should("have.attr", "data-cy-state", "loaded")
      .within(() => {
        cy.get('[data-cy="insight-dot"][data-cy-warning="false"]').should("exist");
        cy.get('[data-cy="insight-dot"][data-cy-warning="true"]').should("not.exist");
      });

    // Performance card: green dot present, no amber dot
    cy.get('[data-cy="insights-card-performance"]', { timeout: 10000 })
      .should("have.attr", "data-cy-state", "loaded")
      .within(() => {
        cy.get('[data-cy="insight-dot"][data-cy-warning="false"]').should("exist");
        cy.get('[data-cy="insight-dot"][data-cy-warning="true"]').should("not.exist");
      });
  });

  it("should render all 5 insight module cards", () => {
    createUser();
    upgradeToPremium();

    const allModuleEntries = [
      {
        id: "fin_analytics",
        userEmail: testUser.email,
        createdAt: 1_000_000_000_000,
        data: {
          currentMonth: { totalIncome: 5000, totalExpense: 6500, savingsRate: -30, topSpendingCategory: "Food", topSpendingAmount: 2000, budgetUtilization: 130, overspentCategories: ["Food"], recurringSubscriptions: [], hiddenFees: [] },
          trend: { savingsRateDelta: -10, spendingDelta: 20, incomeDelta: 0 },
          insights: ["Monthly spending exceeds income. Consider adjusting budget."],
        },
      },
      {
        id: "hel_analytics",
        userEmail: testUser.email,
        createdAt: 1_000_000_000_000,
        data: {
          averages: { sleep: 7, steps: 8000, calories: 2200, water: 2 },
          workouts: { countLast7Days: 6, totalCaloriesBurned: 2000, mostFrequentType: "Running" },
          trends: { sleepDelta: 0.5, stepsDelta: 500 },
          insights: ["Great consistency! You've worked out 5+ times this week."],
        },
      },
      {
        id: "hab_analytics",
        userEmail: testUser.email,
        createdAt: 1_000_000_000_000,
        data: {
          totalActive: 5,
          completedToday: 3,
          completionRateThisWeek: 60,
          longestCurrentStreak: 7,
          atRiskHabits: ["Morning Meditation"],
          insights: [`Habit "Morning Meditation" is at risk of breaking. Get back on track!`],
        },
      },
      {
        id: "gol_analytics",
        userEmail: testUser.email,
        createdAt: 1_000_000_000_000,
        data: {
          total: 10,
          completed: 4,
          inProgress: 4,
          overdue: 2,
          completionRate: 40,
          nearingDeadline: [],
          insights: ["2 goals are overdue. Re-prioritize your focus."],
        },
      },
      {
        id: "per_analytics",
        userEmail: testUser.email,
        createdAt: 1_000_000_000_000,
        data: {
          latestScore: 85,
          averageScore30Days: 80,
          trend: 5,
          strongestMetric: "Focus",
          weakestMetric: "Energy",
          insights: ["Productivity is trending up this week."],
        },
      },
    ];

    seedAnalyticsCache(allModuleEntries);
    cy.visit("/");
    cy.get('[data-cy="insights-section"]', { timeout: 15000 }).should("exist");

    // All 5 cards must exist in loaded state with at least 1 insight item each
    const modules = ["finance", "health", "habits", "goals", "performance"] as const;
    for (const mod of modules) {
      cy.get(`[data-cy="insights-card-${mod}"]`, { timeout: 10000 })
        .should("exist")
        .and("have.attr", "data-cy-state", "loaded")
        .within(() => {
          cy.get('[data-cy="insight-item"]').should("have.length.at.least", 1);
        });
    }
  });
});
