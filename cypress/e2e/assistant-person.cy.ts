// Questions about somebody by name are counted from the transactions, without the model.
import { answerAboutPerson } from "../../src/features/ai/calc/person";
import type { CalcRow } from "../../src/features/ai/calc/spec";

const row = (date: string, amount: number, merchant: string, type: CalcRow["type"] = "expense", category = "Transfers"): CalcRow => ({ date, amount, merchant, type, category });
const rows: CalcRow[] = [
  row("2025-11-03", 900, "Hari Shyam"),
  row("2026-07-05", 500, "Hari Shyam"),
  row("2026-08-10", 1500, "Hari Shyam"),
  row("2026-11-12", 250, "Hari Shyam"),
  row("2026-09-01", 2000, "Hari Shyam", "income"),
  row("2026-09-02", 340, "Hotel Harish", "expense", "Food & Dining"),
  row("2026-10-02", 700, "Priya Nair"),
  row("2026-10-04", 300, "Priya Raman"),
  row("2026-10-09", 80, "Groceries", "expense", "Groceries"),
];
const ask = (q: string) => answerAboutPerson(q, rows, { today: new Date(2026, 11, 29) });

describe("Assistant: questions about a person", () => {
  it("adds up what was sent this year, and lists each payment", () => {
    const answer = ask("How much I sent to hari shyam in this year show how much each also");
    expect(answer).to.contain("You sent 2,250 to Hari Shyam").and.to.contain("3 payments").and.to.contain("You also received 2,000");
    expect(answer).to.contain("12 Nov 2026: 250").and.to.contain("5 Jul 2026: 500").and.not.to.contain("2025");
  });

  it("finds the person by one name, but not a longer word that starts with it", () => {
    expect(ask("How much I sent to hari in this year")).to.contain("2,250").and.not.to.contain("Harish");
    expect(ask("how much did i pay hotel harish")).to.contain("340");
  });

  it("follows the period and the direction that were asked for", () => {
    expect(ask("how much did I send to Hari last year")).to.contain("900");
    expect(ask("how much did I send to Hari in august")).to.contain("1,500");
    expect(ask("how much did I receive from Hari this year")).to.match(/^You received 2,000 from Hari Shyam/);
    expect(ask("how much did I send to Hari")).to.contain("3,150");
    expect(ask("how much did I send to Hari this month")).to.contain("Nothing with Hari Shyam").and.to.contain("12 Nov 2026");
  });

  it("shows everybody who shares the name", () => {
    expect(ask("how much did I send to priya")).to.contain("1,000").and.to.contain("Priya Nair: 700").and.to.contain("Priya Raman: 300");
  });

  it("says so when nobody has that name", () => {
    expect(ask("how much did I send to ravi this year")).to.contain("can't find the name “ravi”");
  });

  it("leaves other questions alone", () => {
    ["how much did I spend this month", "how much did I spend on groceries", "how much have I sent to groceries", "what is my average payment to hari per month", "who is hari"].forEach((q) =>
      expect(ask(q), q).to.equal(null),
    );
  });
});
