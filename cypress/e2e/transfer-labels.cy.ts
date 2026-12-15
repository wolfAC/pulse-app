import {
  applyChoice,
  choiceValue,
  groupPeople,
  looksLikePerson,
  parseChoice,
  personKey,
  type LabelRow,
} from "../../src/features/finance/utils/transfer-labels";

const row = (over: Partial<LabelRow>): LabelRow => ({ counterParty: "Ravi", type: "expense", amount: 100, category: "Other", ...over });

describe("sorting transfers: who looks like a person", () => {
  it("takes short plain names that nothing recognised", () => {
    ["Ravi", "MVIMAL", "Mr Suriy", "Aditya Kumar", "K. Ramesh", "O'Neil"].forEach((name) => expect(looksLikePerson(row({ counterParty: name })), name).to.equal(true));
  });

  it("leaves out merchants the keywords knew, cash, own transfers and anything that is not a name", () => {
    expect(looksLikePerson(row({ counterParty: "Swiggy", category: "Food & Dining" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "TANGEDCO", category: "Bills & Utilities" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "ATM cash" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "Cash" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "Sbi Transaction" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "unknown" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "ANBUCHE", type: "self" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "Ab" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "One Two Three Four" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "89051528 635988 28FEB26" }))).to.equal(false);
    expect(looksLikePerson(row({ counterParty: "Ravi99" }))).to.equal(false);
  });

  it("includes people who paid you as well as people you paid", () => {
    expect(looksLikePerson(row({ counterParty: "Deena", type: "income", category: "Other Income" }))).to.equal(true);
    expect(looksLikePerson(row({ counterParty: "Acme", type: "income", category: "Salary" }))).to.equal(false);
  });
});

describe("sorting transfers: groups", () => {
  it("groups by name regardless of case, with totals each way, the most money first", () => {
    const rows = [
      row({ counterParty: "Ravi", amount: 500 }),
      row({ counterParty: "RAVI", amount: 300 }),
      row({ counterParty: "Ravi", type: "income", category: "Other Income", amount: 200 }),
      row({ counterParty: "Deena", amount: 5000 }),
      row({ counterParty: "Swiggy", category: "Food & Dining", amount: 9999 }),
      row({ counterParty: "Amrish", amount: 800 }),
    ];
    const groups = groupPeople(rows);
    expect(groups.map((g) => g.key)).to.deep.equal(["deena", "ravi", "amrish"]);
    expect(groups[1]).to.deep.equal({ key: "ravi", person: "Ravi", count: 3, out: 800, in: 200, rows: [0, 1, 2] });
    expect(groups[0]).to.include({ out: 5000, in: 0, count: 1 });
    expect(groupPeople([])).to.deep.equal([]);
  });

  it("makes names comparable", () => {
    expect(personKey("  Aditya   KUMAR ")).to.equal("aditya kumar");
  });
});

describe("sorting transfers: what a choice does", () => {
  const debts = [
    { id: "owed", direction: "owed_to_me" as const },
    { id: "owe", direction: "i_owe" as const },
  ];

  it("round-trips the choices through their select values", () => {
    expect(parseChoice(choiceValue({ kind: "category", category: "Food & Dining" }))).to.deep.equal({ kind: "category", category: "Food & Dining" });
    expect(parseChoice(choiceValue({ kind: "loan", id: "L1" }))).to.deep.equal({ kind: "loan", id: "L1" });
    expect(parseChoice(choiceValue({ kind: "debt", id: "d1" }))).to.deep.equal({ kind: "debt", id: "d1" });
    expect(parseChoice("none")).to.equal(null);
    expect(parseChoice(undefined)).to.equal(null);
    expect(parseChoice("cat:")).to.equal(null);
    expect(parseChoice("weird:1")).to.equal(null);
  });

  it("files payments under a chosen category", () => {
    expect(applyChoice({ kind: "category", category: "Education" }, row({}), debts)).to.deep.equal({ category: "Education" });
    expect(applyChoice(null, row({}), debts)).to.deep.equal({});
  });

  it("links money paid out to a loan, but never money coming in", () => {
    expect(applyChoice({ kind: "loan", id: "L1" }, row({}), debts)).to.deep.equal({ category: "EMI & Loans", loanId: "L1" });
    expect(applyChoice({ kind: "loan", id: "L1" }, row({ type: "income" }), debts)).to.deep.equal({});
  });

  it("links payments to a debt only the right way round", () => {
    // someone who owes you pays you: money in
    expect(applyChoice({ kind: "debt", id: "owed" }, row({ type: "income" }), debts)).to.deep.equal({ category: "Reimbursement", debtId: "owed" });
    expect(applyChoice({ kind: "debt", id: "owed" }, row({ type: "expense" }), debts)).to.deep.equal({});
    // you repay someone you owe: money out
    expect(applyChoice({ kind: "debt", id: "owe" }, row({ type: "expense" }), debts)).to.deep.equal({ category: "EMI & Loans", debtId: "owe" });
    expect(applyChoice({ kind: "debt", id: "owe" }, row({ type: "income" }), debts)).to.deep.equal({});
    expect(applyChoice({ kind: "debt", id: "gone" }, row({}), debts)).to.deep.equal({});
  });

  it("never touches a transfer between your own accounts", () => {
    expect(applyChoice({ kind: "category", category: "Education" }, row({ type: "self" }), debts)).to.deep.equal({});
  });
});
