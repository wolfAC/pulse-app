// Guided creation for the other trackers: what code reads from a sentence, what is asked, and that each saves
// through the tracker's own table only after the user confirms.
import { typedDb } from "../../src/db/dexie";
import { budgetAction } from "../../src/features/ai/creation/actions/budget";
import { eventAction } from "../../src/features/ai/creation/actions/event";
import { habitAction } from "../../src/features/ai/creation/actions/habit";
import { medicineAction, vitalAction, workoutAction } from "../../src/features/ai/creation/actions/health";
import { parseAmount, parseMinutes, parseTime } from "../../src/features/ai/creation/actions/shared";
import { savingsAction } from "../../src/features/ai/creation/actions/savings";
import { groundArgs } from "../../src/features/ai/creation/interpret";
import { ACTIONS, detectAction } from "../../src/features/ai/creation/registry";
import { answer, startSession } from "../../src/features/ai/creation/session";
import { toLocalDateKey } from "../../src/utils/date-key";
import { assistantReplies, clearAnalytics, seedFinanceAnalytics, visitAssistant, waitForAnalytics, sayToAssistant } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const today = new Date(2026, 11, 19); // 19 Dec 2026
const categories = ["Food & Dining", "Transportation", "Shopping", "Bills & Utilities"];
const ctx = { today, defaultContext: "personal" as const, categories };

describe("Creation: shared readers", () => {
  it("reads money, minutes and times", () => {
    expect(parseAmount("save 50k for a bike by 30 June")).to.equal(50000);
    expect(parseAmount("target ₹1,50,000")).to.equal(150000);
    expect(parseAmount("about 1.5 lakh")).to.equal(150000);
    expect(parseAmount("by 30 June")).to.equal(undefined);
    expect(parseAmount("on the 5th")).to.equal(undefined);
    expect(parseAmount("7 hours", { units: true })).to.equal(7);
    expect(parseMinutes("1 hour 20 min")).to.equal(80);
    expect(parseMinutes("45 minutes")).to.equal(45);
    expect(parseTime("every morning at 7am")).to.equal("07:00");
    expect(parseTime("at 6:30 pm")).to.equal("18:30");
  });
});

describe("Creation: requests are told apart", () => {
  const cases: [string, string | undefined][] = [
    ["create a savings goal", "create_savings_goal"],
    ["save 50k for a bike by June", "create_savings_goal"],
    ["create a goal", "create_goal"],
    ["start a habit to meditate", "create_habit"],
    ["add an event: got promoted", "create_event"],
    ["set a budget for food", "create_budget"],
    ["log a workout", "log_workout"],
    ["I ran 5 km in 28 minutes", "log_workout"],
    ["add medicine Metformin 500 mg", "add_medicine"],
    ["log my weight 72 kg", "log_health"],
    ["I slept 7 hours yesterday", "log_health"],
    ["add expense 450 lunch", undefined],
    ["how much did I spend on food?", undefined],
    ["how do I set a budget?", undefined],
    ["what is my weight trend", undefined],
  ];
  cases.forEach(([text, name]) => it(`"${text}" is ${name ?? "left to the normal pipeline"}`, () => expect(detectAction(text)?.name).to.equal(name)));
});

describe("Creation: what code reads from one sentence", () => {
  it("savings goals", () => {
    expect(savingsAction.fromText("save 50k for a bike by June", ctx)).to.deep.equal({ title: "Bike", targetAmount: "50000", deadline: "2027-06-30" });
    expect(savingsAction.fromText("create a savings goal called Vacation of 2 lakh, I already saved 20000", ctx)).to.deep.equal({
      title: "Vacation",
      targetAmount: "200000",
      currentAmount: "20000",
    });
    expect(savingsAction.fromText("create a savings goal", ctx)).to.deep.equal({});
  });
  it("habits", () => {
    expect(habitAction.fromText("start a habit to meditate every morning at 7am", ctx)).to.deep.equal({ name: "Meditate", frequency: "daily", reminderTime: "07:00" });
    expect(habitAction.fromText("create a habit to read 3 times a week", ctx)).to.deep.equal({ name: "Read", frequency: "weekly", targetPerWeek: "3" });
  });
  it("events", () => {
    expect(eventAction.fromText("add an event: got promoted on 5 March, career, high impact", ctx)).to.deep.equal({
      title: "Got promoted",
      startDate: "2027-03-05",
      category: "career",
      impactLevel: "4",
    });
  });
  it("budgets, using the user's own category names", () => {
    expect(budgetAction.fromText("set a budget of 5000 for food", ctx)).to.deep.equal({ category: "Food & Dining", limit: "5000" });
    expect(budgetAction.fromText("set a budget for shopping 8000 for next month", ctx)).to.deep.equal({ category: "Shopping", limit: "8000", month: "2027-01" });
    expect(budgetAction.fromText("set a budget", ctx)).to.deep.equal({});
  });
  it("workouts", () => {
    expect(workoutAction.fromText("log a 5 km run for 30 minutes", ctx)).to.deep.equal({ type: "running", duration: "30", distance: "5" });
    expect(workoutAction.fromText("I ran 5 km in 28 minutes, 320 calories yesterday", ctx)).to.deep.equal({
      type: "running",
      duration: "28",
      distance: "5",
      caloriesBurned: "320",
      date: "2026-12-18",
    });
  });
  it("medicines", () => {
    expect(medicineAction.fromText("add medicine Metformin 500 mg twice a day", ctx)).to.deep.equal({ name: "Metformin", dose: "500", unit: "mg", frequency: "twice_daily" });
  });
  it("health readings", () => {
    expect(vitalAction.fromText("log my weight 72 kg", ctx)).to.deep.equal({ metricType: "weight", value: "72" });
    expect(vitalAction.fromText("I slept 7 hours yesterday", ctx)).to.deep.equal({ metricType: "sleep", value: "7", date: "2026-12-18" });
  });
});

describe("Creation: sentences as the real speech model wrote them", () => {
  // Written by the on-device Whisper model from spoken clips (src-tauri `stt::tests::real_model`).
  it("a goal", () => {
    expect(detectAction("Create a goal to learn guitar by next month. High priority")?.name).to.equal("create_goal");
    expect(ACTIONS.find((a) => a.name === "create_goal")?.fromText("Create a goal to learn guitar by next month. High priority", ctx)).to.deep.equal({
      title: "Learn guitar",
      dueDate: "2027-01-19",
      priority: "high",
    });
  });
  it("a savings goal", () => {
    expect(detectAction("Save 50,000 Rupees for a bike by June.")?.name).to.equal("create_savings_goal");
    expect(savingsAction.fromText("Save 50,000 Rupees for a bike by June.", ctx)).to.deep.equal({ title: "Bike", targetAmount: "50000", deadline: "2027-06-30" });
  });
  it("a medicine, even with the name misheard", () => {
    const read = medicineAction.fromText("Add medicine met form in 500 mg twice a day.", ctx);
    expect(read).to.include({ dose: "500", unit: "mg", frequency: "twice_daily" });
    expect(read.name).to.be.a("string");
  });
  it("a run heard as 'Iran'", () => {
    expect(detectAction("Iran 5 km and 28 minutes")?.name).to.equal("log_workout");
    expect(workoutAction.fromText("Iran 5 km and 28 minutes", ctx)).to.deep.equal({ type: "running", duration: "28", distance: "5" });
  });
});

describe("Creation: asking only what is missing", () => {
  it("budget: lists the categories and takes a short answer", () => {
    const first = startSession(budgetAction, "set a budget", ctx);
    if (first.kind !== "ask") throw new Error("expected a question");
    expect(first.question).to.contain("Which category").and.to.contain("Food & Dining");
    const second = answer(budgetAction, first.session, "transport", ctx);
    if (second.kind !== "ask") throw new Error("expected a question");
    expect(second.session.args.category).to.equal("Transportation");
    expect(second.question).to.contain("limit");
    const done = answer(budgetAction, second.session, "3k", ctx);
    if (done.kind !== "review") throw new Error("expected a review");
    expect(done.session.args).to.include({ category: "Transportation", limit: "3000", month: "2026-12" });
  });
  it("workout: asks the type and duration, fills the rest with defaults", () => {
    const first = startSession(workoutAction, "log a workout", ctx);
    if (first.kind !== "ask") throw new Error("expected a question");
    const second = answer(workoutAction, first.session, "yoga", ctx);
    if (second.kind !== "ask") throw new Error("expected a question");
    expect(second.question).to.contain("minutes");
    const done = answer(workoutAction, second.session, "45", ctx);
    if (done.kind !== "review") throw new Error("expected a review");
    expect(done.session.args).to.include({ type: "yoga", duration: "45", name: "Yoga", caloriesBurned: "0", date: "2026-12-19" });
  });
  it("medicine: a name reply that also has the dose and frequency fills all of them", () => {
    const first = startSession(medicineAction, "add medicine", ctx);
    if (first.kind !== "ask") throw new Error("expected a question");
    const next = answer(medicineAction, first.session, "Metformin 500 mg twice a day", ctx);
    expect(next.kind).to.equal("review");
    if (next.kind !== "review") return;
    expect(next.session.args).to.include({ name: "Metformin", dose: "500", unit: "mg", frequency: "twice_daily" });
  });
  it("medicine: a reply with the dose and unit fills both", () => {
    const first = startSession(medicineAction, "add a medicine", ctx);
    if (first.kind !== "ask") throw new Error("expected a question");
    const second = answer(medicineAction, first.session, "Vitamin D", ctx);
    if (second.kind !== "ask") throw new Error("expected a question");
    const third = answer(medicineAction, second.session, "1000 iu", ctx);
    if (third.kind !== "ask") throw new Error("expected the frequency question");
    expect(third.session.args).to.include({ name: "Vitamin D", dose: "1000", unit: "iu" });
    const done = answer(medicineAction, third.session, "skip", ctx);
    expect(done.kind).to.equal("review");
  });
  it("event: asks what happened, defaults the date to today", () => {
    const first = startSession(eventAction, "log an event", ctx);
    if (first.kind !== "ask") throw new Error("expected a question");
    const second = answer(eventAction, first.session, "Moved to a new city", ctx);
    if (second.kind !== "ask") throw new Error("expected the date question");
    const done = answer(eventAction, second.session, "skip", ctx);
    if (done.kind !== "review") throw new Error("expected a review");
    expect(done.session.args).to.include({ title: "Moved to a new city", startDate: "2026-12-19", category: "personal", impactLevel: "3" });
  });
  it("every action validates before saving", () => {
    ACTIONS.forEach((a) => expect(a.validate({}, []), a.name).to.have.property("ok", false));
  });
});

describe("Creation: numbers the model gives are checked too", () => {
  it("keeps a number the message supports and drops an invented one", () => {
    const say = "save 50k for a bike by June";
    expect(groundArgs(savingsAction, { title: "Bike", targetAmount: 50000, deadline: "2027-06-30", currentAmount: 9000 }, say, ctx)).to.deep.equal({
      title: "Bike",
      targetAmount: "50000",
      deadline: "2027-06-30",
    });
  });
  it("matches choices written with spaces", () => {
    expect(groundArgs(vitalAction, { metricType: "heart_rate", value: 72 }, "log my heart rate 72", ctx)).to.deep.equal({ metricType: "heart_rate", value: "72" });
  });
});

describe("Creation: in the chat, each saves to its own table after Save", () => {
  const testUser = { email: "create-trackers@example.com", name: "Create Trackers", pin: "123456" };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
    clearAnalytics(testUser.email);
    visitAssistant("", { model: null });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(3000); // the app works the numbers out again after a pause
  });

  const say = (text: string) => sayToAssistant(text);
  const save = () => {
    cy.get('[data-cy="plan-confirm"]').click();
    cy.get('[data-cy="plan-result"]').should("have.attr", "data-cy-status", "saved");
  };

  it("savings goal", () => {
    say("save 50k for a bike by June");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="plan-field-targetAmount"]').should("have.value", "50000");
    cy.wrap(null).then(() => typedDb.savingsGoals.toArray()).should("have.length", 0);
    save();
    cy.contains("Savings goal added").should("exist");
    cy.wrap(null).then(() => typedDb.savingsGoals.toArray()).then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ title: "Bike", targetAmount: 50000, currentAmount: 0 });
    });
  });

  it("habit, with a typed fix before saving", () => {
    say("start a habit to meditate every morning at 7am");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="plan-field-reminderTime"]').should("have.value", "07:00");
    say("make it weekly");
    cy.get('[data-cy="plan-field-frequency-weekly"]').should("have.attr", "aria-pressed", "true");
    save();
    cy.wrap(null).then(() => typedDb.habits.toArray()).then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ name: "Meditate", frequency: "weekly", reminderTime: "07:00", targetPerWeek: 3 });
    });
  });

  it("budget, asking for the category", () => {
    say("set a budget");
    assistantReplies().last().should("contain.text", "Which category");
    say("food");
    assistantReplies().last().should("contain.text", "limit");
    say("5000");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    save();
    cy.wrap(null).then(() => typedDb.budgets.toArray()).then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ category: "Food & Dining", limit: 5000 });
    });
  });

  it("workout, medicine and a health reading", () => {
    say("I ran 5 km in 28 minutes");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    save();
    cy.contains("Saved: Running", { timeout: 10000 }).should("exist");
    cy.wrap(null).then(() => typedDb.healthWorkouts.toArray()).then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ type: "running", duration: 28, distance: 5, name: "Running" });
    });

    say("add medicine Metformin 500 mg twice a day");
    cy.get('[data-cy="plan-card"]').last().should("exist");
    cy.get('[data-cy="plan-confirm"]').click();
    cy.wrap(null).then(() => typedDb.healthMedicines.toArray()).should("have.length", 1);
    cy.wrap(null).then(() => typedDb.healthMedicines.toArray()).then((rows) => expect(rows[0]).to.include({ name: "Metformin", dose: "500", unit: "mg", frequency: "twice_daily" }));

    say("log my weight 72 kg");
    cy.get('[data-cy="plan-confirm"]').click();
    cy.contains("Saved: Weight", { timeout: 10000 }).should("exist");
    cy.wrap(null).then(() => typedDb.healthEntries.toArray()).then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ type: "weight", value: 72 });
      // Read back the way the health pages do, it is still today
      expect(new Date(rows[0].createdAt).toISOString().slice(0, 10)).to.equal(toLocalDateKey(Date.now()));
    });
  });

  it("event", () => {
    say("add an event: got promoted on 5 March, career, high impact");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="plan-field-category-career"]').should("have.attr", "aria-pressed", "true");
    save();
    cy.wrap(null).then(() => typedDb.events.toArray()).then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ title: "Got promoted", category: "career", startDate: "2027-03-05", impactLevel: 4 });
    });
  });
});
