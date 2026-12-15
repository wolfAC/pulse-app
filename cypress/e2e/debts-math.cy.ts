import { isFixedCommitment, isLoanPayment } from "../../src/features/finance/utils/commitments";
import {
  debtCandidates,
  debtKeyOf,
  debtState,
  equalShares,
  netViews,
  normalizePerson,
  personWords,
  settledAmounts,
  summarizeDebts,
  validateShares,
  type DebtShape,
  type DebtTx,
} from "../../src/features/finance/utils/debts";

const NOW = new Date(2026, 11, 15);
const day = (d: string) => `${d}T00:00:00.000Z`;

const debt = (over: Partial<DebtShape> & { id: string }): DebtShape => ({ person: "Ravi", direction: "owed_to_me", amount: 1000, date: "2026-12-01", ...over });
const tx = (over: Partial<DebtTx> & { id: string }): DebtTx => ({ type: "expense", amount: 100, transactionDate: day("2026-12-05"), ...over });

describe("debts: people and states", () => {
  it("reduces a name for matching", () => {
    expect(normalizePerson("Mr. Aditya  K")).to.equal("aditya k");
    expect(normalizePerson("  SMT Indhu ")).to.equal("indhu");
    expect(normalizePerson("Dr. Ravi-Kumar")).to.equal("ravi kumar");
    expect(debtKeyOf("Ravi ", "owed_to_me", 1000, "2026-12-01")).to.equal(debtKeyOf("ravi", "owed_to_me", 1000, "2026-12-01"));
    expect(debtKeyOf("Ravi", "owed_to_me", 1000, "2026-12-01")).not.to.equal(debtKeyOf("Ravi", "i_owe", 1000, "2026-12-01"));
  });

  it("works out what is left and the status", () => {
    expect(debtState({ amount: 1000 }, 0)).to.deep.equal({ settled: 0, remaining: 1000, percent: 0, status: "open" });
    expect(debtState({ amount: 1000 }, 250)).to.deep.equal({ settled: 250, remaining: 750, percent: 25, status: "partly" });
    expect(debtState({ amount: 1000 }, 1000)).to.include({ remaining: 0, percent: 100, status: "settled" });
    expect(debtState({ amount: 1000 }, 1500)).to.include({ remaining: 0, status: "settled" }); // paid too much
    expect(debtState({ amount: 1000, writtenOff: true }, 250)).to.include({ remaining: 750, status: "written_off" });
  });

  it("counts income against money owed to you and expenses against money you owe, and nothing else", () => {
    const debts = [debt({ id: "a" }), debt({ id: "b", direction: "i_owe" })];
    const txs = [
      tx({ id: "1", type: "income", amount: 400, debtId: "a" }),
      tx({ id: "2", type: "expense", amount: 999, debtId: "a" }), // wrong way round for money owed to me
      tx({ id: "3", type: "expense", amount: 6000, debtId: "b" }),
      tx({ id: "4", type: "income", amount: 5, debtId: "b" }),
      tx({ id: "5", type: "income", amount: 77, debtId: "a", deleted: true }),
      tx({ id: "6", type: "income", amount: 88, debtId: "missing" }),
    ];
    expect(settledAmounts(debts, txs)).to.deep.equal({ a: 400, b: 6000 });
  });

  it("summarises what is open, by person and direction, leaving out settled, written-off and deleted debts", () => {
    const debts = [
      debt({ id: "a", person: "Ravi", amount: 3493 }),
      debt({ id: "b", person: "ravi", amount: 1000 }), // the same person, written differently
      debt({ id: "c", person: "Amrish", amount: 2000 }),
      debt({ id: "d", person: "Deena", amount: 3495 }),
      debt({ id: "e", person: "Gone", amount: 500, deleted: true }),
      debt({ id: "f", person: "Lost", amount: 700, writtenOff: true }),
      debt({ id: "g", person: "Aditya", direction: "i_owe", amount: 35000 }),
    ];
    const txs = [tx({ id: "1", type: "income", amount: 3495, debtId: "d" }), tx({ id: "2", type: "expense", amount: 10000, debtId: "g" })];
    const s = summarizeDebts(debts, txs);
    expect(s.owedToMe).to.deep.equal({ total: 6493, people: [{ person: "Ravi", remaining: 4493 }, { person: "Amrish", remaining: 2000 }] });
    expect(s.iOwe).to.deep.equal({ total: 25000, people: [{ person: "Aditya", remaining: 25000 }] });
  });
});

describe("debts: splitting an expense", () => {
  it("splits evenly between you and the others, leaving any odd paisa with you", () => {
    expect(equalShares(16000, ["Ravi", "Deena", "Amrish"])).to.deep.equal({
      shares: [{ person: "Ravi", amount: 4000 }, { person: "Deena", amount: 4000 }, { person: "Amrish", amount: 4000 }],
      yourShare: 4000,
    });
    const odd = equalShares(100, ["A", "B"]);
    expect(odd.shares.map((s) => s.amount)).to.deep.equal([33.33, 33.33]);
    expect(odd.yourShare).to.equal(33.34);
  });

  it("checks the shares: named, above zero, never more than the expense", () => {
    expect(validateShares(16000, [{ person: "Ravi", amount: 3493 }, { person: "Deena", amount: 3495 }])).to.deep.equal({ ok: true, yourShare: 9012 });
    expect(validateShares(16000, [{ person: "Ravi", amount: 16000 }])).to.deep.equal({ ok: true, yourShare: 0 });
    expect(validateShares(16000, []).ok).to.equal(false);
    expect(validateShares(16000, [{ person: " ", amount: 100 }]).ok).to.equal(false);
    expect(validateShares(16000, [{ person: "Ravi", amount: 0 }]).ok).to.equal(false);
    const over = validateShares(16000, [{ person: "Ravi", amount: 9000 }, { person: "Deena", amount: 7000.01 }]);
    expect(over).to.deep.equal({ ok: false, error: "The shares add up to more than the expense." });
  });
});

describe("debts: net views (money that was only passed along)", () => {
  // Rent of 16,000 paid by the user; three friends owe 3,493 + 3,493 + 3,495 and have paid it back.
  const rent = tx({ id: "rent", amount: 16000, counterParty: "Landlord", category: "Bills & Utilities" });
  const shares = [
    debt({ id: "s1", person: "Ravi", amount: 3493, expenseId: "rent" }),
    debt({ id: "s2", person: "Deena", amount: 3493, expenseId: "rent" }),
    debt({ id: "s3", person: "Amrish", amount: 3495, expenseId: "rent" }),
  ];
  const paidBack = [
    tx({ id: "p1", type: "income", amount: 3493, debtId: "s1", counterParty: "Ravi" }),
    tx({ id: "p2", type: "income", amount: 3493, debtId: "s2", counterParty: "Deena" }),
    tx({ id: "p3", type: "income", amount: 3495, debtId: "s3", counterParty: "Amrish" }),
  ];
  const salary = tx({ id: "sal", type: "income", amount: 45000, category: "Salary" });

  it("takes the friends' shares off the rent and their repayments out of income", () => {
    const n = netViews([rent, salary, ...paidBack], shares);
    expect(n).to.include({ grossExpense: 16000, othersShare: 10481, lentOut: 0, netSpending: 5519 });
    expect(n).to.include({ grossIncome: 55481, repaymentsReceived: 10481, borrowedIn: 0, netIncome: 45000 });
    expect(n.shared).to.deep.equal([{ expenseId: "rent", title: "Landlord", amount: 16000, othersShare: 10481, received: 10481, yourNet: 5519 }]);
  });

  it("still takes off a share that has not been paid yet, and shows how much has come back", () => {
    const n = netViews([rent, salary, paidBack[0], paidBack[1]], shares);
    expect(n.netSpending).to.equal(5519); // what they owe is not your spending, paid or not
    expect(n.repaymentsReceived).to.equal(6986);
    expect(n.shared[0]).to.include({ othersShare: 10481, received: 6986, yourNet: 5519 });
  });

  it("counts a repayment made in another month when told about every transaction", () => {
    const thisMonth = [rent, salary];
    const n = netViews(thisMonth, shares, [...thisMonth, ...paidBack]);
    expect(n.shared[0].received).to.equal(10481);
    expect(n.repaymentsReceived).to.equal(0); // none arrived this month
  });

  it("does not take off a share the friend will never pay (written off)", () => {
    const n = netViews([rent], [shares[0], shares[1], { ...shares[2], writtenOff: true }]);
    expect(n.othersShare).to.equal(6986);
    expect(n.netSpending).to.equal(9014);
  });

  it("never takes off more than the expense", () => {
    const n = netViews([tx({ id: "e", amount: 1000 })], [debt({ id: "x", amount: 1500, expenseId: "e" })]);
    expect(n.othersShare).to.equal(1000);
    expect(n.netSpending).to.equal(0);
  });

  it("leaves out money lent out and money borrowed, as they are not spending or income", () => {
    const lent = tx({ id: "lent", amount: 2000, counterParty: "Amrish" });
    const borrowed = tx({ id: "loan-in", type: "income", amount: 35000, counterParty: "Aditya" });
    const n = netViews(
      [lent, borrowed, tx({ id: "tea", amount: 50 }), salary],
      [debt({ id: "d1", person: "Amrish", amount: 2000, originTxId: "lent" }), debt({ id: "d2", person: "Aditya", direction: "i_owe", amount: 35000, originTxId: "loan-in" })],
    );
    expect(n).to.include({ grossExpense: 2050, lentOut: 2000, netSpending: 50 });
    expect(n).to.include({ grossIncome: 80000, borrowedIn: 35000, netIncome: 45000 });
  });

  it("ignores deleted transactions and deleted debts", () => {
    const n = netViews([{ ...rent, deleted: true }, salary], shares.map((s) => ({ ...s, deleted: true })));
    expect(n).to.include({ grossExpense: 0, othersShare: 0, netSpending: 0, grossIncome: 45000 });
  });

  it("changes nothing when there are no debts", () => {
    const n = netViews([rent, salary], []);
    expect(n).to.include({ grossExpense: 16000, netSpending: 16000, grossIncome: 45000, netIncome: 45000 });
    expect(n.shared).to.deep.equal([]);
  });
});

describe("debts: finding payments for a person", () => {
  it("takes the distinctive words of a name", () => {
    expect(personWords("Mr. Aditya Kumar")).to.deep.equal(["aditya", "kumar"]);
    expect(personWords("Al")).to.deep.equal([]);
  });

  it("suggests unlinked payments of the right kind that mention the person", () => {
    const rows = [
      tx({ id: "a", counterParty: "ADITYA K", amount: 10000 }),
      tx({ id: "b", counterParty: "UPI/DR/1/Aditya/payment", amount: 500 }),
      tx({ id: "c", counterParty: "Aditya", type: "income" }), // wrong way for money you owe
      tx({ id: "d", counterParty: "Aditya", debtId: "x" }), // already counted
      tx({ id: "e", counterParty: "Aditya", loanId: "L" }), // belongs to a loan
      tx({ id: "f", counterParty: "Aditya", deleted: true }),
      tx({ id: "g", counterParty: "Aditya", transactionDate: day("2025-01-01") }), // over a year ago
      tx({ id: "h", counterParty: "Swiggy" }),
    ];
    expect(debtCandidates("Aditya Kumar", rows, "expense", NOW).map((c) => c.tx.id)).to.deep.equal(["a", "b"]);
    expect(debtCandidates("Aditya", rows, "income", NOW).map((c) => c.tx.id)).to.deep.equal(["c"]);
    expect(debtCandidates("Al", rows, "expense", NOW)).to.deep.equal([]); // too short to match on
  });
});

describe("debts: commitments", () => {
  it("counts a payment towards money you owe a person as a fixed commitment, but never money coming in", () => {
    expect(isFixedCommitment({ type: "expense", category: "Other", debtId: "d1" })).to.equal(true);
    expect(isFixedCommitment({ type: "income", category: "Reimbursement", debtId: "d1" })).to.equal(false);
    expect(isLoanPayment({ type: "expense", category: "Other", debtId: "d1" })).to.equal(true);
  });
});
