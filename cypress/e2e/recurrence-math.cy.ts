import { isFixedCommitment, isLoanPayment } from "../../src/features/finance/utils/commitments";
import {
  advanceDue,
  anchorDayOf,
  daysUntil,
  dueItems,
  dueLabel,
  missedCount,
  recurringKeyOf,
  todayLocal,
  type Frequency,
} from "../../src/features/finance/utils/recurrence";

describe("recurring payments: dates", () => {
  it("steps daily, weekly and fortnightly payments across month and year ends", () => {
    expect(advanceDue("2026-12-31", "daily")).to.equal("2027-01-01");
    expect(advanceDue("2026-02-28", "daily")).to.equal("2026-03-01");
    expect(advanceDue("2028-02-28", "daily")).to.equal("2028-02-29"); // leap year
    expect(advanceDue("2026-12-28", "weekly")).to.equal("2027-01-04");
    expect(advanceDue("2026-02-20", "biweekly")).to.equal("2026-03-06");
  });

  it("keeps a monthly payment on its day, and returns to the 31st after a short month", () => {
    expect(advanceDue("2026-01-15", "monthly", 15)).to.equal("2026-02-15");
    expect(advanceDue("2026-12-15", "monthly", 15)).to.equal("2027-01-15");
    expect(advanceDue("2026-01-31", "monthly", 31)).to.equal("2026-02-28");
    expect(advanceDue("2026-02-28", "monthly", 31)).to.equal("2026-03-31");
    expect(advanceDue("2026-03-31", "monthly", 31)).to.equal("2026-04-30");
    expect(advanceDue("2028-01-31", "monthly", 31)).to.equal("2028-02-29");
    // Without an anchor it follows the date it was given.
    expect(advanceDue("2026-01-31", "monthly")).to.equal("2026-02-28");
  });

  it("walks a whole year of a 31st-of-the-month payment without drifting", () => {
    let day = "2026-01-31";
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      day = advanceDue(day, "monthly", 31);
      seen.push(day);
    }
    expect(seen).to.deep.equal([
      "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31", "2026-06-30", "2026-07-31",
      "2026-08-31", "2026-09-30", "2026-10-31", "2026-11-30", "2026-12-31", "2027-01-31",
    ]);
  });

  it("handles yearly payments, including 29 February", () => {
    expect(advanceDue("2026-06-10", "yearly")).to.equal("2027-06-10");
    expect(advanceDue("2028-02-29", "yearly", 29)).to.equal("2029-02-28");
    expect(advanceDue("2029-02-28", "yearly", 29)).to.equal("2030-02-28");
    expect(advanceDue("2031-02-28", "yearly", 29)).to.equal("2032-02-29");
  });

  it("reads the anchor day, today and day differences", () => {
    expect(anchorDayOf("2026-05-31")).to.equal(31);
    expect(todayLocal(new Date(2026, 0, 5, 23, 59))).to.equal("2026-01-05");
    expect(daysUntil("2026-03-01", "2026-02-27")).to.equal(2);
    expect(daysUntil("2026-02-27", "2026-03-01")).to.equal(-2);
    expect(daysUntil("2027-01-01", "2026-12-31")).to.equal(1);
  });

  it("labels what is due", () => {
    expect(dueLabel("2026-06-15", "2026-06-15")).to.equal("Due today");
    expect(dueLabel("2026-06-16", "2026-06-15")).to.equal("Due tomorrow");
    expect(dueLabel("2026-06-20", "2026-06-15")).to.equal("Due in 5 days");
    expect(dueLabel("2026-06-14", "2026-06-15")).to.equal("1 day overdue");
    expect(dueLabel("2026-06-10", "2026-06-15")).to.equal("5 days overdue");
  });

  it("finds what is due: active, not deleted, not past its end date, earliest first", () => {
    const base = { isActive: true, deleted: false };
    const items = [
      { id: "later", ...base, nextDueDate: "2026-06-14" },
      { id: "future", ...base, nextDueDate: "2026-06-16" },
      { id: "today", ...base, nextDueDate: "2026-06-15" },
      { id: "earliest", ...base, nextDueDate: "2026-05-01" },
      { id: "paused", isActive: false, deleted: false, nextDueDate: "2026-05-01" },
      { id: "gone", isActive: true, deleted: true, nextDueDate: "2026-05-01" },
      { id: "ended", ...base, nextDueDate: "2026-06-01", endDate: "2026-05-31" },
    ];
    expect(dueItems(items, "2026-06-15").map((i) => i.id)).to.deep.equal(["earliest", "later", "today"]);
  });

  it("counts missed due dates, so an overdue EMI shows how many are waiting", () => {
    const item = { nextDueDate: "2026-03-10", frequency: "monthly" as Frequency, anchorDay: 10 };
    expect(missedCount(item, "2026-03-09")).to.equal(0);
    expect(missedCount(item, "2026-03-10")).to.equal(1);
    expect(missedCount(item, "2026-06-10")).to.equal(4);
    expect(missedCount({ ...item, endDate: "2026-04-30" }, "2026-06-10")).to.equal(2);
  });

  it("builds the sync key from name, amount and frequency, ignoring case and spacing", () => {
    expect(recurringKeyOf("  Car   EMI ", 12000, "monthly")).to.equal(recurringKeyOf("car emi", 12000, "monthly"));
    expect(recurringKeyOf("Car EMI", 12000, "monthly")).not.to.equal(recurringKeyOf("Car EMI", 12000, "yearly"));
  });
});

describe("fixed commitments", () => {
  it("counts EMIs, loan instalments and recurring posts as commitments, but only expenses", () => {
    expect(isFixedCommitment({ type: "expense", category: "EMI & Loans" })).to.equal(true);
    expect(isFixedCommitment({ type: "expense", category: "Other", loanId: "l1" })).to.equal(true);
    expect(isFixedCommitment({ type: "expense", category: "Entertainment", recurringId: "r1" })).to.equal(true);
    expect(isFixedCommitment({ type: "expense", category: "Food & Dining" })).to.equal(false);
    expect(isFixedCommitment({ type: "income", category: "EMI & Loans" })).to.equal(false);
  });

  it("treats only loans as loan payments (a subscription is not an EMI)", () => {
    expect(isLoanPayment({ type: "expense", category: "EMI & Loans" })).to.equal(true);
    expect(isLoanPayment({ type: "expense", category: "Other", loanId: "l1" })).to.equal(true);
    expect(isLoanPayment({ type: "expense", category: "Entertainment", recurringId: "r1" })).to.equal(false);
  });
});
