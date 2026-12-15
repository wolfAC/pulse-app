// The SBI parser reads the text of a statement PDF, one string per visual line (what the import worker
// hands every parser). These lines copy the layout of a real statement with invented names and amounts.
import { detect, parse, summarize } from "../../public/parsers/sbi.parser.js";

const HEADER = ["Welcome:", "As on 15-12-2026", "Mr. Test Holder Q", "STATEMENT OF ACCOUNT", "State Bank of India", "Testtown", "Statement From : 01-12-2026 to 15-12-2026"];
const BRANCH = ["0097735162098 AT 63718 SME", "TESTTOWN"];

const LINES = [
  ...HEADER,
  "Balance",
  "DEP TFR",
  "04/12/2026 04/12/2026 - - 45,000.00 46,000.00",
  "UPI/CR/611111111111/ACMEC",
  "ORP/ICIC/acme@icici/SALARY",
  ...BRANCH,
  "WDL TFR",
  "05/12/2026 05/12/2026 - 3,606.00 - 42,394.00",
  "UPI/DR/622222222222/KREDITB",
  "EE/HDFC/kreditbee@hdfc/emi",
  ...BRANCH,
  "ATM WDL ATM CASH",
  "10/12/2026 10/12/2026 - 4,000.00 - 38,394.00",
  "601510008884 TESTTOWN",
  "TESTTOWNxyz",
  "Page no. 1",
  // a new page: the column header comes first, then the next row's type line
  "Balance",
  "DEP TFR",
  "11/12/2026 11/12/2026 UPI/CR/655555555555/Mr - - 100.00 38,494.00",
  "Sam/IOBA/sam@iob/Paym",
  ...BRANCH,
  "DEP TFR UPI/CR/677777777777/TESTHOL",
  "13/12/2026 13/12/2026 - - 150.00 38,644.00",
  "DER/CNRB/test@cnrb/note",
  ...BRANCH,
  "WDL TFR",
  "14/12/2026 14/12/2026 UPI/DR/600000000001/ADITYA - 10,000.00 - 28,644.00",
  "K/SBIN/aditya@sbi/loan",
  ...BRANCH,
  "14/12/2026 14/12/2026 89051528 635988 28NOV26 01DEC26 - 49.20 - 28,594.80",
  "Page no. 2",
  "Statement Summary : 01-12-2026 To 15-12-2026",
  "Brought Forward ( ) Dr Count Cr Count Total Debits ( ) Total Credits ( ) Closing Balance ( )",
  "1,000.00CR 4 3 17,655.20 45,250.00",
  "28,594.80CR",
  "Please do not share your ATM, Debit/Credit Card number, PIN with anyone.",
  "This is a computer generated statement and does not require a signature.",
  "Page no. 3",
];

describe("SBI statement parser: recognising a statement", () => {
  it("detects an SBI statement of account", () => {
    expect(detect(LINES)).to.equal(true);
  });

  it("looks through the whole text for the bank's name (it is not on the first page)", () => {
    const lines = [...Array(70).fill("filler line"), "State Bank of India", "STATEMENT OF ACCOUNT", "04/12/2026 04/12/2026 - - 1.00 2.00"];
    expect(detect(lines)).to.equal(true);
  });

  it("does not claim another bank's statement, or text with no transactions", () => {
    expect(detect(["Canara Bank", "Statement of Account", "01/04/2026 UPI-X 500.00 12000.00"])).to.equal(false);
    expect(detect(["State Bank of India", "STATEMENT OF ACCOUNT", "no rows here"])).to.equal(false);
    expect(detect([])).to.equal(false);
  });
});

describe("SBI statement parser: reading rows", () => {
  const rows = parse(LINES);

  it("reads every transaction and nothing else", () => {
    expect(rows).to.have.length(7);
    expect(rows.map((r) => r.date)).to.deep.equal(["04 Dec, 2026", "05 Dec, 2026", "10 Dec, 2026", "11 Dec, 2026", "13 Dec, 2026", "14 Dec, 2026", "14 Dec, 2026"]);
  });

  it("takes the direction from the cell the amount is in, not from keywords", () => {
    expect(rows.map((r) => [r.flow, r.amount])).to.deep.equal([
      ["credit", 45000], ["debit", 3606], ["debit", 4000], ["credit", 100], ["credit", 150], ["debit", 10000], ["debit", 49.2],
    ]);
    expect(rows[0].type).to.equal("income");
    expect(rows[1].type).to.equal("expense");
  });

  it("keeps the running balance of each row", () => {
    expect(rows.map((r) => r.balance)).to.deep.equal([46000, 42394, 38394, 38494, 38644, 28644, 28594.8]);
  });

  it("joins a UPI narration that was cut mid-word, and drops the branch lines after it", () => {
    expect(rows[0].details).to.equal("DEP TFR UPI/CR/611111111111/ACMECORP/ICIC/acme@icici/SALARY");
    expect(rows[0].counterParty).to.equal("ACMECORP");
    expect(rows[1].counterParty).to.equal("KREDITBEE");
    expect(rows[1].refId).to.equal("622222222222");
    expect(rows[0].details).not.to.contain("TESTTOWN");
    expect(rows[0].details).not.to.contain("0097735162098");
  });

  it("keeps the space after a title in a name", () => {
    expect(rows[3].counterParty).to.equal("Mr Sam");
  });

  it("reads a description that starts on the date line, and one that starts on the type line", () => {
    expect(rows[3].details).to.equal("DEP TFR UPI/CR/655555555555/Mr Sam/IOBA/sam@iob/Paym");
    expect(rows[4].details).to.contain("UPI/CR/677777777777/TESTHOLDER/CNRB/test@cnrb/note");
    expect(rows[5].counterParty).to.equal("ADITYAK");
  });

  it("names a cash withdrawal as ATM cash, with its words separated", () => {
    expect(rows[2].counterParty).to.equal("ATM cash");
    expect(rows[2].details).to.equal("ATM WDL ATM CASH 601510008884 TESTTOWN TESTTOWNxyz");
  });

  it("uses the type when a line is only reference numbers and dates", () => {
    expect(rows[6].counterParty).to.equal("SBI transaction");
    expect(rows[6].details).to.contain("89051528 635988");
  });

  it("sets aside a transfer to yourself: the bank's cut-down version of the holder's name", () => {
    expect(rows[4].type).to.equal("self");
    expect(rows[4].flow).to.equal("credit");
    expect(rows.filter((r) => r.type === "self")).to.have.length(1);
  });

  it("also treats the note 'self' as a transfer to yourself", () => {
    const lines = [...HEADER, "WDL TFR", "05/12/2026 05/12/2026 - 500.00 - 9,500.00", "UPI/DR/600000000009/SOMEON", "E/SBIN/x@sbi/self", ...BRANCH];
    expect(parse(lines)[0].type).to.equal("self");
  });

  it("does not mistake a different person with a similar start for the account holder", () => {
    const lines = [...HEADER, "WDL TFR", "05/12/2026 05/12/2026 - 500.00 - 9,500.00", "UPI/DR/600000000009/TESTER", "BOB/SBIN/x@sbi/lunch", ...BRANCH];
    expect(parse(lines)[0].type).to.equal("expense"); // "testerbob" is not the start of "testholderq"
  });

  it("works when the first row on a page has no type line", () => {
    const lines = [...HEADER, "Balance", "04/12/2026 04/12/2026 INTEREST CREDIT - - 12.00 1,012.00"];
    const r = parse(lines);
    expect(r).to.have.length(1);
    expect(r[0]).to.include({ flow: "credit", amount: 12, balance: 1012 });
  });
});

describe("SBI statement parser: care with odd input", () => {
  it("trusts the balance when it disagrees with the cell", () => {
    // the debit cell holds 500 but the balance went UP by 500: it was money in
    const lines = [...HEADER, "WDL TFR", "04/12/2026 04/12/2026 - - 1,000.00 2,000.00", "UPI/CR/600000000001/ONE", "/SBIN/x@sbi/a", ...BRANCH, "WDL TFR", "05/12/2026 05/12/2026 - 500.00 - 2,500.00", "UPI/CR/600000000002/TWO", "/SBIN/y@sbi/b", ...BRANCH];
    const r = parse(lines);
    expect(r.map((x) => x.flow)).to.deep.equal(["credit", "credit"]);
  });

  it("skips a row it cannot read instead of guessing", () => {
    const lines = [...HEADER, "04/12/2026 04/12/2026 - - - 1,000.00", "05/12/2026 05/12/2026 - 10.00 20.00 1,000.00", "06/12/2026 06/12/2026 something odd"];
    expect(parse(lines)).to.deep.equal([]);
  });

  it("ignores everything from the summary on, and page furniture in between", () => {
    const withTail = [...LINES, "07/12/2026 07/12/2026 - 1.00 - 1.00"];
    expect(parse(withTail)).to.have.length(7);
  });

  it("returns nothing for empty input", () => {
    expect(parse([])).to.deep.equal([]);
  });
});

describe("SBI statement parser: the statement's own summary", () => {
  it("reads the counts and totals printed at the end", () => {
    expect(summarize(LINES)).to.deep.equal({ broughtForward: 1000, drCount: 4, crCount: 3, totalDebits: 17655.2, totalCredits: 45250, closingBalance: 28594.8 });
  });

  it("matches what was read from the rows", () => {
    const rows = parse(LINES);
    const s = summarize(LINES)!;
    const sum = (flow: string) => Math.round(rows.filter((r) => r.flow === flow).reduce((t, r) => t + r.amount, 0) * 100) / 100;
    expect(rows.filter((r) => r.flow === "debit")).to.have.length(s.drCount);
    expect(rows.filter((r) => r.flow === "credit")).to.have.length(s.crCount);
    expect(sum("debit")).to.equal(s.totalDebits);
    expect(sum("credit")).to.equal(s.totalCredits);
    expect(rows[rows.length - 1].balance).to.equal(s.closingBalance);
  });

  it("is null when the statement has no summary", () => {
    expect(summarize(HEADER)).to.equal(null);
    expect(summarize(["Statement Summary", "nothing useful"])).to.equal(null);
  });
});
