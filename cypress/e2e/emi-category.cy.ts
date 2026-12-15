import { categories } from "../../src/features/finance/constants";
import { mapCategory } from "../../src/lib/finance/category-mapper";
import { mentionsName, vetSpec } from "../../src/features/ai/calc/interpret";
import type { CalcSpec } from "../../src/features/ai/calc/spec";
import { parseTransactionDraft } from "../../src/features/ai/utils/transaction-draft";

const NOW = new Date(2026, 5, 15, 10, 0, 0);

const draftOf = (q: string, context: "personal" | "work" = "personal") => {
  const r = parseTransactionDraft(q, { now: NOW, context });
  if (!r.ok) throw new Error(`expected a draft for: ${q}`);
  return r.draft;
};

describe("EMI & Loans category", () => {
  it("is one of the expense categories, before Other", () => {
    const list = categories.expense;
    expect(list).to.include("EMI & Loans");
    expect(list.indexOf("EMI & Loans")).to.be.lessThan(list.indexOf("Other"));
  });

  it("is not offered for work expenses or income", () => {
    expect(categories.workExpense).not.to.include("EMI & Loans");
    expect(categories.income).not.to.include("EMI & Loans");
  });

  describe("statement import mapping", () => {
    it("maps EMI and loan lines to the category", () => {
      [
        ["HDFC BANK", "ACH D- HDFC LTD EMI 4821"],
        ["Bajaj Finserv", "NACH debit"],
        ["", "Home Loan instalment"],
        ["", "CAR LOAN EMI"],
        ["Muthoot", "personal loan repayment"],
        ["", "Mortgage payment"],
      ].forEach(([who, details]) => {
        expect(mapCategory("expense", who, details), `${who} ${details}`).to.equal("EMI & Loans");
      });
    });

    it("beats a generic word that appears in the same line", () => {
      expect(mapCategory("expense", "Bajaj Finance", "EMI bill payment store")).to.equal("EMI & Loans");
    });

    it("does not catch words that only contain it", () => {
      expect(mapCategory("expense", "Seemingly Cafe", "lunch")).to.equal("Food & Dining");
      expect(mapCategory("expense", "Loanee Mart", "x")).to.equal("Shopping");
    });

    it("recognises common lenders by name", () => {
      [
        "SLICE", "Kredit Bee", "KREDITBEE", "SMFG India Credit", "PayU Finance", "Money View", "MoneyView", "Fibe", "EarlySalary",
        "LazyPay", "Mpokket", "Stashfin", "Kissht", "Muthoot Finance", "Manappuram", "Navi Finserv", "HDB Financial Services",
      ].forEach((name) => {
        expect(mapCategory("expense", name, `UPI/DR/123456/${name}/payment`), name).to.equal("EMI & Loans");
      });
    });

    it("never turns income into an EMI", () => {
      expect(mapCategory("income", "Bank", "loan disbursal")).to.equal("Other Income");
    });
  });

  describe("chat and scanned drafts", () => {
    it("picks the category from the sentence", () => {
      expect(draftOf("add expense 12000 car emi")).to.include({ amount: 12000, category: "EMI & Loans", categorySource: "keywords" });
      expect(draftOf("paid 8500 home loan instalment")).to.include({ category: "EMI & Loans" });
    });

    it("picks a lender named in the sentence", () => {
      expect(draftOf("paid 3600 to kreditbee").category).to.equal("EMI & Loans");
      expect(draftOf("paid 5520 moneyview").category).to.equal("EMI & Loans");
    });

    it("treats ambiguous names as a lender only next to a loan word", () => {
      expect(draftOf("paid 2332 slice emi").category).to.equal("EMI & Loans");
      expect(draftOf("slice loan repayment 2332").category).to.equal("EMI & Loans");
      expect(draftOf("bought a slice of pizza 120").category).not.to.equal("EMI & Loans");
      expect(draftOf("navi app recharge 199").category).not.to.equal("EMI & Loans");
    });

    it("leaves the category empty for work expenses, where it is not offered", () => {
      expect(draftOf("add work expense 12000 car emi", "work").category).to.equal("");
    });
  });

  describe("assistant calculator", () => {
    it("lets a short word such as EMI name the category, as a whole word only", () => {
      expect(mentionsName("how much emi did I pay last month", "EMI & Loans")).to.equal(true);
      expect(mentionsName("total loans this year", "EMI & Loans")).to.equal(true);
      expect(mentionsName("what is seemingly my total", "EMI & Loans")).to.equal(false);
      expect(mentionsName("how much on food", "EMI & Loans")).to.equal(false);
    });

    it("keeps a reading that names the category and rejects one that invents it", () => {
      const spec: CalcSpec = { op: "sum", measure: "expense", category: "EMI & Loans", period: "last_month" };
      expect(vetSpec(spec, "how much EMI did I pay last month")).to.not.equal(null);
      expect(vetSpec(spec, "how much did I spend last month")).to.equal(null);
    });
  });
});
