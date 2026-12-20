// Dashboard insights and the on-device model: the focus strip (model picks, code checks), actions next to
// insights, summaries for habits and goals, and the button that writes them on request.
import { typedDb } from "../../src/db/dexie";
import { buildSummaryContext } from "../../src/features/ai/utils/ai-context";
import { isFocusFresh } from "../../src/features/ai/hooks/use-narrative-generator";
import {
  candidateSignature,
  collectCandidates,
  FOCUS_GRAMMAR,
  focusJsonSchema,
  focusMessages,
  parseFocusReply,
  pickFocus,
  rankByUrgency,
  urgency,
  type InsightCandidate,
} from "../../src/features/insights/utils/focus";
import { insightAction } from "../../src/features/insights/utils/insight-actions";
import {
  clearAnalytics,
  financeAnalytics,
  seedFinanceAnalytics,
  seedModuleAnalytics,
  visitDashboardWithAssistant,
  waitForAnalytics,
} from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const c = (module: InsightCandidate["module"], text: string): InsightCandidate => ({ module, text });

const POOL: InsightCandidate[] = [
  c("finance", "Spending over budget in Dining this month"),
  c("finance", "Negative cash flow — spending exceeds income"),
  c("health", "Averaging 5.2h sleep — below 7h target"),
  c("health", "No workouts logged this week"),
  c("habits", "Reading missed last 3 days — at risk"),
  c("goals", "2 goals are overdue — focus needed"),
  c("performance", "Productivity is trending up this week"),
];

describe("Insights AI: choosing and ordering (pure)", () => {
  it("collects insights from every topic, skipping blanks, repeats and non-text", () => {
    const result = {
      finance: { insights: ["A", "A", "  "] },
      health: { insights: [42, "B"] },
      goals: { insights: ["C"] },
    } as never;
    expect(collectCandidates(result)).to.deep.equal([c("finance", "A"), c("health", "B"), c("goals", "C")]);
    expect(collectCandidates(null)).to.deep.equal([]);
  });

  it("orders by urgency and keeps the original order between equals", () => {
    expect(urgency("Reading missed last 3 days — at risk")).to.equal(3);
    expect(urgency("Averaging 5.2h sleep — below 7h target")).to.equal(2);
    expect(urgency("3 recurring subscriptions detected this month")).to.equal(1);
    expect(urgency("Savings rate up 4% vs last month")).to.equal(0);
    expect(rankByUrgency(POOL).map((x) => x.text)).to.deep.equal([
      POOL[0].text,
      POOL[1].text,
      POOL[4].text,
      POOL[5].text,
      POOL[2].text,
      POOL[3].text,
      POOL[6].text,
    ]);
  });

  it("makes a signature that ignores order but notices any change", () => {
    const reversed = [...POOL].reverse();
    expect(candidateSignature(reversed)).to.equal(candidateSignature(POOL));
    expect(candidateSignature(POOL.slice(1))).not.to.equal(candidateSignature(POOL));
    expect(candidateSignature([...POOL.slice(1), c("goals", "Something else")])).not.to.equal(candidateSignature(POOL));
  });

  it("reads the model's reply as positions and drops anything out of range", () => {
    expect(parseFocusReply('{"top":[2,5,1]}', 7)).to.deep.equal([1, 4, 0]);
    expect(parseFocusReply('Sure! {"top":[3]} done', 7)).to.deep.equal([2]);
    expect(parseFocusReply('{"top":[2,2,9,0,-1,1.5,"4",3,4]}', 7)).to.deep.equal([1, 2, 3]);
    expect(parseFocusReply('{"top":[1,2,3,4,5]}', 7)).to.deep.equal([0, 1, 2]);
    expect(parseFocusReply('{"top":[]}', 7)).to.equal(null);
    expect(parseFocusReply('{"top":[99]}', 7)).to.equal(null);
    expect(parseFocusReply("nothing here", 7)).to.equal(null);
    expect(parseFocusReply("{broken", 7)).to.equal(null);
  });

  it("uses the model's pick only when it was made from today's insights", () => {
    const signature = candidateSignature(POOL);
    const pick = { signature, texts: [POOL[5].text, POOL[2].text] };
    const used = pickFocus(POOL, pick);
    expect(used.source).to.equal("model");
    expect(used.items.map((x) => x.text)).to.deep.equal(pick.texts);

    expect(pickFocus(POOL, { ...pick, signature: "stale" }).source).to.equal("rules");
    expect(pickFocus(POOL, { signature, texts: ["Not a real insight"] }).source).to.equal("rules");
    expect(pickFocus(POOL, { signature, texts: [] }).source).to.equal("rules");
    expect(pickFocus(POOL, null).items).to.have.length(3);
    expect(pickFocus([], null).items).to.deep.equal([]);
  });

  it("knows when a pick is fresh", () => {
    const sig = candidateSignature(POOL);
    const morning = new Date(2026, 11, 19, 8).getTime();
    expect(isFocusFresh({ signature: sig, texts: ["x"], createdAt: morning }, sig, new Date(2026, 11, 19, 23))).to.equal(true);
    expect(isFocusFresh({ signature: sig, texts: ["x"], createdAt: morning }, sig, new Date(2026, 11, 20, 1))).to.equal(false);
    expect(isFocusFresh({ signature: "other", texts: ["x"], createdAt: morning }, sig, new Date(2026, 11, 19, 9))).to.equal(false);
    expect(isFocusFresh(null, sig)).to.equal(false);
  });

  it("asks for numbers only, and the constraints are well formed", () => {
    const messages = focusMessages(POOL);
    expect(messages[1].content).to.contain("1. [finance] Spending over budget").and.to.contain("7. [performance]");
    expect(messages[0].content).to.contain("Reply only with JSON");
    expect(FOCUS_GRAMMAR).to.contain("root ::=").and.to.contain("n ::=");
    const schema = JSON.parse(focusJsonSchema(7));
    expect(schema.properties.top.items.maximum).to.equal(7);
    expect(schema.properties.top.maxItems).to.equal(3);
  });

  it("offers a next step only for insights it understands", () => {
    expect(insightAction("finance", POOL[0].text)).to.deep.include({ label: "See budgets" });
    expect(insightAction("finance", POOL[0].text)?.href).to.contain("/assistant?domain=finance&q=Which%20budgets");
    expect(insightAction("finance", POOL[1].text)?.label).to.equal("Why is it changing?");
    expect(insightAction("health", POOL[3].text)).to.deep.equal({ label: "Log a workout", href: "/assistant?domain=health&q=Log%20a%20workout" });
    expect(insightAction("health", POOL[2].text)?.label).to.equal("Sleep trend");
    expect(insightAction("habits", POOL[4].text)).to.deep.equal({ label: "Open habits", href: "/habits" });
    expect(insightAction("goals", POOL[5].text)).to.deep.equal({ label: "Review goals", href: "/goals" });
    expect(insightAction("performance", POOL[6].text)?.href).to.contain("domain=performance");
    expect(insightAction("habits", "5 habits tracked")).to.equal(null);
    expect(insightAction("finance", "Something unrecognised")).to.equal(null);
  });

  it("builds facts for habits and goals, and none when there is no data", () => {
    const habits = { totalActive: 3, completedToday: 1, completionRateThisWeek: 62.5, longestCurrentStreak: 9, atRiskHabits: ["Reading"], insights: ["Reading missed last 3 days — at risk"] };
    const goals = { total: 4, completed: 1, inProgress: 3, overdue: 2, completionRate: 25, nearingDeadline: ["Run 10k"], insights: [] };
    const habitFacts = buildSummaryContext("habits", { habits } as never);
    expect(habitFacts.hasData).to.equal(true);
    expect(habitFacts.text).to.contain("Active habits: 3").and.to.contain("Done today: 1 of 3").and.to.contain("Habits at risk of breaking: Reading");
    const goalFacts = buildSummaryContext("goals", { goals } as never);
    expect(goalFacts.text).to.contain("Overdue goals: 2").and.to.contain("Due soon: Run 10k");
    expect(buildSummaryContext("habits", { habits: { ...habits, totalActive: 0 } } as never).hasData).to.equal(false);
    expect(buildSummaryContext("goals", undefined).hasData).to.equal(false);
  });
});

describe("Insights AI: on the dashboard", () => {
  const testUser = { email: "insights-ai@example.com", name: "Insights AI", pin: "123456" };

  const health = {
    averages: { sleep: 5.2, steps: 9000, calories: 2100, water: 2.5 },
    workouts: { countLast7Days: 0, totalCaloriesBurned: 0, mostFrequentType: "" },
    trends: { sleepDelta: -0.5, stepsDelta: 100 },
    insights: [POOL[2].text, POOL[3].text],
  };
  const performance = { latestScore: 75, averageScore30Days: 72, trend: 3, strongestMetric: "Focus", weakestMetric: "Rest", insights: [POOL[6].text] };
  const habits = { totalActive: 3, completedToday: 1, completionRateThisWeek: 60, longestCurrentStreak: 9, atRiskHabits: ["Reading"], insights: [POOL[4].text] };
  const goals = { total: 4, completed: 1, inProgress: 3, overdue: 2, completionRate: 25, nearingDeadline: [], insights: [POOL[5].text] };

  const seedAll = () => {
    seedFinanceAnalytics(testUser.email, { ...financeAnalytics, insights: [POOL[0].text, POOL[1].text] });
    seedModuleAnalytics(testUser.email, "hel", health);
    seedModuleAnalytics(testUser.email, "per", performance);
    seedModuleAnalytics(testUser.email, "hab", habits);
    seedModuleAnalytics(testUser.email, "gol", goals);
  };

  const openDashboard = (options: Parameters<typeof visitDashboardWithAssistant>[0] = {}) => {
    clearAnalytics(testUser.email);
    visitDashboardWithAssistant(options);
    cy.get('[data-cy="insights-section"]', { timeout: 20000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedAll();
  };

  const rows = (type: string) => cy.wrap(null).then(() => typedDb.aiInsightsCache.where("userEmail").equals(testUser.email).filter((i) => i.insightType === type).toArray());

  function waitForRow(id: string, attemptsLeft = 60): void {
    cy.wrap(null)
      .then(() => typedDb.aiInsightsCache.get(id))
      .then((row) => {
        if (row) return;
        if (attemptsLeft <= 0) throw new Error(`${id} was never written`);
        cy.wait(500);
        waitForRow(id, attemptsLeft - 1);
      });
  }

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  it("puts the most urgent insights first, with a next step, and no model needed", () => {
    openDashboard({ engine: false });
    cy.get('[data-cy="insights-focus"]', { timeout: 15000 }).should("have.attr", "data-cy-source", "rules");
    cy.get('[data-cy="focus-item"]').should("have.length", 3);
    cy.get('[data-cy="focus-item"]').eq(0).should("contain.text", "Spending over budget in Dining").and("have.attr", "data-cy-module", "finance");
    cy.get('[data-cy="focus-item"]').eq(2).should("contain.text", "Reading missed last 3 days");
    cy.get('[data-cy="focus-source"]').should("contain.text", "Most urgent first");
    cy.get('[data-cy="focus-action"]').first().should("have.attr", "href").and("contain", "Which%20budgets");
    // Insights in the cards get their own next step too.
    cy.get('[data-cy="insights-card-goals"] [data-cy="insight-action"]').should("have.attr", "href", "/goals");
    cy.get('[data-cy="insights-card-health"] [data-cy="insight-action"]').first().should("have.attr", "href").and("contain", "domain=health");
    // Nothing is offered without a chosen model that is on the device.
    cy.get('[data-cy="insights-write"]').should("not.exist");
  });

  it("writes summaries (habits and goals too) and a pick on request, then frees the model", () => {
    openDashboard({
      modelDownloaded: true,
      engine: {
        tokenDelayMs: 5,
        replyWhen: [
          { system: /decide what to look at first/, reply: '{"top":[6,3,5]}' },
          { system: /./, reply: "A few things need attention. Pick one small step today." },
        ],
      },
    });
    cy.get('[data-cy="insights-focus"]', { timeout: 15000 }).should("have.attr", "data-cy-source", "rules");
    cy.window().its("__loadedModel").should("be.undefined"); // nothing loads on its own
    cy.get('[data-cy="insights-write"]').should("contain.text", "Write AI summaries").click();

    waitForRow(`ai_narrative_habits_${testUser.email}`);
    waitForRow(`ai_narrative_goals_${testUser.email}`);
    waitForRow(`ai_focus_${testUser.email}`);
    cy.get('[data-cy="insights-card-habits"] [data-cy="insight-narrative"]', { timeout: 15000 })
      .should("contain.text", "Pick one small step")
      .find('[data-cy="insight-narrative-source"]')
      .should("contain.text", "Written on this device");
    cy.get('[data-cy="insights-focus"]').should("have.attr", "data-cy-source", "model");
    cy.get('[data-cy="focus-item"]').eq(0).should("have.attr", "data-cy-module", "goals");
    cy.get('[data-cy="focus-item"]').eq(1).should("have.attr", "data-cy-module", "health");
    cy.get('[data-cy="focus-source"]').should("contain.text", "Picked on this device");

    // Everything is current, so the button goes away and the model is released.
    cy.get('[data-cy="insights-write"]').should("not.exist");
    cy.window().its("__unloadCalls").should("be.gte", 1);
    rows("ai_narrative").should("have.length.at.least", 4);
    // The model chose positions; the stored pick is the analytics' own words.
    rows("ai_focus").then((list) => {
      expect(JSON.parse(list[0].content).texts).to.deep.equal([POOL[5].text, POOL[2].text, POOL[4].text]);
    });
  });

  it("ignores a pick that is nonsense, and keeps the urgency order", () => {
    openDashboard({
      modelDownloaded: true,
      engine: { tokenDelayMs: 5, replyWhen: [{ system: /decide what to look at first/, reply: '{"top":[99,0]}' }, { system: /./, reply: "Things look steady. Keep going." }] },
    });
    cy.get('[data-cy="insights-write"]', { timeout: 15000 }).click();
    waitForRow(`ai_narrative_goals_${testUser.email}`);
    cy.get('[data-cy="insights-write"]', { timeout: 15000 }).should("not.exist");
    rows("ai_focus").should("have.length", 0);
    cy.get('[data-cy="insights-focus"]').should("have.attr", "data-cy-source", "rules");
  });

  it("does not offer to write while the model is not on the device", () => {
    openDashboard({ modelDownloaded: false });
    cy.get('[data-cy="insights-focus"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="insights-write"]').should("not.exist");
  });

  it("says so, and keeps the insights, when the model cannot start", () => {
    openDashboard({ modelDownloaded: true, engine: { loadError: "Out of memory" } });
    cy.get('[data-cy="insights-write"]', { timeout: 15000 }).click();
    cy.get('[data-cy="insights-write-error"]', { timeout: 15000 }).should("contain.text", "could not start");
    cy.get('[data-cy="insights-focus"]').should("have.attr", "data-cy-source", "rules");
    cy.get('[data-cy="insights-card-finance"] [data-cy="insight-item"]').should("have.length.at.least", 1);
  });
});

describe("Insights AI: health insights come from what was logged", () => {
  const user = { email: "insights-health@example.com", name: "Insights Health", pin: "123456" };

  type HealthCache = { data?: { insights?: string[]; averages?: { sleep: number } } };
  const pollHealth = (tries: number): Cypress.Chainable<HealthCache | undefined> =>
    cy
      .wrap(null)
      .then(() => typedDb.analyticsCache.get(`hel_${user.email}`))
      .then((entry) => {
        const found = entry as unknown as HealthCache | undefined;
        if (found?.data?.insights || tries <= 0) return cy.wrap(found);
        return cy.wait(500).then(() => pollHealth(tries - 1));
      });

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("does not claim 0 hours of sleep or 0 steps when nothing was logged", () => {
    cy.wrap(null).then(() => typedDb.analyticsCache.delete(`hel_${user.email}`));
    cy.visit("/");
    pollHealth(40).then((entry) => {
      const insights = entry?.data?.insights ?? [];
      expect(entry?.data, "health analytics").to.not.equal(undefined);
      expect(insights.some((i) => /Averaging/.test(i)), insights.join(" | ")).to.equal(false);
    });
  });

  it("still warns when low sleep was actually logged", () => {
    const now = Date.now();
    cy.wrap(null).then(() =>
      typedDb.healthEntries.put({ id: "sleep-1", userEmail: user.email, type: "sleep", value: 4.5, unit: "hours", createdAt: now, updatedAt: now } as never),
    );
    cy.wrap(null).then(() => typedDb.analyticsCache.delete(`hel_${user.email}`));
    cy.visit("/");
    pollHealth(40).then((entry) => {
      expect(entry?.data?.insights?.some((i) => /Averaging 4\.5h sleep/.test(i)), (entry?.data?.insights ?? []).join(" | ")).to.equal(true);
    });
  });
});
