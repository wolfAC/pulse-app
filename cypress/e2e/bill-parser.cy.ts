// Pure-function tests for reading a bill from OCR text. No page is visited.
import { billToDraft, parseBillText } from "../../src/features/ai/utils/bill-parser";

const now = new Date("2026-12-12T10:00:00");
const parse = (text: string, dayFirst = true) => parseBillText(text, { now, dayFirst });

const SUPERMARKET = `D MART
Avenue Supermarts Ltd
Plot 12, Sector 5, Navi Mumbai 410206
GSTIN: 27AABCA1234B1Z5
TAX INVOICE
Bill No: 10458 Date: 05/12/2026 18:42
Item Qty Rate Amount
Basmati Rice 1kg 2 120.00 240.00
Toor Dal 1kg 1 165.00 165.00
Amul Butter 500g 1 285.00 285.00
Sub Total 690.00
CGST 2.5% 8.20
SGST 2.5% 8.20
Round off -0.40
Total Items: 3
Net Payable 706.00
Thank you visit again`;

const RESTAURANT = `THE BOMBAY CANTEEN
Kamala Mills, Lower Parel, Mumbai
GST No: 27AAECB1234C1ZX
Date: 11-12-2026   Time: 21:05
Table: 14   Bill No: 8892
Paneer Tikka 1 420.00
Butter Naan 4 240.00
Dal Makhani 1 380.00
Sub Total 1040.00
Service Charge 5% 52.00
CGST 2.5% 27.30
SGST 2.5% 27.30
Round off 0.40
Grand Total 1147.00`;

const CAFE = `CAFE COFFEE DAY
Indiranagar, Bengaluru
Date 10/12/26 08:15
Cappuccino 1 185.00
Veg Sandwich 1 150.00
Total 335.00
CGST 2.5% 8.00
Paid by UPI 335.00`;

const FUEL = `INDIAN OIL CORPORATION
Highway Petro Fuel Station
Date: 09/12/2026
Product: PETROL
Rate/Ltr: 102.45
Volume(Ltr): 20.00
Amount: Rs. 2049.00`;

const PHARMACY = `APOLLO PHARMACY
Shop 3, Green Park Main, New Delhi 110016
Ph: 011-26851234  DL No: 20B/1234
Invoice No: AP/2612/00457     Date: 08-Dec-2026
Patient: Rahul
Crocin 650 10 tab 2 32.50 65.00
Vitamin C 500 15 tab 1 45.00 45.00
MRP Total 110.00
Discount 11.00
Net Amount 99.00
Bill Total ₹ 99.00`;

const FOOD_APP = `Swiggy
Order ID: 1234567890123
Order placed on 07 Dec 2026, 08:45 PM
Paid to: Truffles Restaurant
Item Total 560.00
Delivery Fee 35.00
Platform Fee 5.00
GST 28.10
Discount -50.00
Grand Total 578.10`;

describe("bill parser: amount", () => {
  it("takes the payable total, not the subtotal, taxes or rounding", () => {
    const bill = parse(SUPERMARKET);
    expect(bill.amounts[0].value).to.equal(706);
    expect(bill.amounts[0].keyword).to.contain("net payable");
    expect(bill.confidence).to.equal("high");
    expect(bill.amounts.map((a) => a.value)).to.not.include(8.2);
  });

  it("handles a restaurant bill with service charge and GST lines", () => {
    expect(parse(RESTAURANT).amounts[0].value).to.equal(1147);
  });

  it("uses Total and the matching card payment together as stronger evidence", () => {
    const bill = parse(CAFE);
    expect(bill.amounts[0].value).to.equal(335);
    expect(bill.confidence).to.equal("high");
  });

  it("reads a bare 'Amount' line and ignores rate and volume", () => {
    const bill = parse(FUEL);
    expect(bill.amounts[0].value).to.equal(2049);
    expect(bill.amounts.find((a) => a.value === 102.45)).to.equal(undefined);
  });

  it("prefers 'Net Amount' after a discount over the MRP total", () => {
    const bill = parse(PHARMACY);
    expect(bill.amounts[0].value).to.equal(99);
    expect(bill.amounts.find((a) => a.value === 110)).to.equal(undefined);
    expect(bill.amounts.find((a) => a.value === 11)).to.equal(undefined);
  });

  it("takes the grand total of an online order, not the item total", () => {
    const bill = parse(FOOD_APP);
    expect(bill.amounts[0].value).to.equal(578.1);
    expect(bill.amounts.map((a) => a.value)).to.include(560); // still offered as another choice
    expect(bill.amounts.map((a) => a.value)).to.not.include(1234567890123);
  });

  it("repairs letters that OCR reads for zeros inside numbers", () => {
    const bill = parse("SHARMA STORES\nDt: 1O/12/2O26\nMilk 1l 56.OO\nBread 40.00\nTOTAL 96.OO");
    expect(bill.amounts[0].value).to.equal(96);
    expect(bill.dates[0].date).to.equal("2026-12-10");
  });

  it("reads Indian digit grouping and rupee symbols", () => {
    expect(parse("SHOWROOM\nTotal ₹ 1,23,456.00").amounts[0].value).to.equal(123456);
    expect(parse("SHOP\nTotal Rs. 12,500").amounts[0].value).to.equal(12500);
    expect(parse("SHOP\nTotal INR 450.50").amounts[0].value).to.equal(450.5);
  });

  it("finds a total whose figure is on the next line", () => {
    expect(parse("SHOP\nItem 100.00\nGRAND TOTAL\n1,234.00").amounts[0].value).to.equal(1234);
  });

  it("prefers the payable total when a bigger 'Total' came before a discount", () => {
    const bill = parse("MEGA MART\nTotal 540.00\nTotal Savings 54.00\nTotal Payable 486.00");
    expect(bill.amounts[0].value).to.equal(486);
    expect(bill.amounts.map((a) => a.value)).to.include(540);
  });

  it("ignores phone numbers, GSTIN, invoice numbers, times and percentages", () => {
    const bill = parse("QUICK MART\nPh: 9876543210\nGSTIN 27AABCA1234B1Z5\nInvoice No 20261212001\nGST 18%\nTime 12:30\nTotal 250.00");
    expect(bill.amounts.map((a) => a.value)).to.deep.equal([250]);
  });

  it("falls back to the last, largest figure with low confidence when no label survives", () => {
    const bill = parse("LOCAL KIRANA\n12/12/2026\nSugar 52.00\nOil 180.00\n232.00");
    expect(bill.amounts[0].value).to.equal(232);
    expect(bill.confidence).to.equal("low");
  });

  it("reports medium confidence when two labelled totals compete", () => {
    const bill = parse("SHOP\nTotal 500.00\nTotal Payable 520.00\nGrand Total 480.00");
    expect(bill.confidence).to.not.equal("high");
    expect(bill.amounts.length).to.be.greaterThan(1);
  });

  it("finds nothing in text with no money", () => {
    const bill = parse("Thank you\nVisit again");
    expect(bill.amounts).to.deep.equal([]);
    expect(bill.confidence).to.equal("low");
    expect(billToDraft("Thank you\nVisit again", { now }).draft).to.equal(null);
  });
});

describe("bill parser: date", () => {
  it("reads the common formats", () => {
    expect(parse(SUPERMARKET).dates[0].date).to.equal("2026-12-05");
    expect(parse(RESTAURANT).dates[0].date).to.equal("2026-12-11");
    expect(parse(CAFE).dates[0].date).to.equal("2026-12-10");
    expect(parse(PHARMACY).dates[0].date).to.equal("2026-12-08");
    expect(parse(FOOD_APP).dates[0].date).to.equal("2026-12-07");
    expect(parse("SHOP\nDate: 2026-11-30\nTotal 10.00").dates[0].date).to.equal("2026-11-30");
    expect(parse("SHOP\nDec 3, 2026\nTotal 10.00").dates[0].date).to.equal("2026-12-03");
  });

  it("follows the day/month convention only when it is ambiguous", () => {
    expect(parse("SHOP\nDate: 03/04/2026\nTotal 10.00", true).dates[0].date).to.equal("2026-04-03");
    expect(parse("SHOP\nDate: 03/04/2026\nTotal 10.00", false).dates[0].date).to.equal("2026-03-04");
    expect(parse("SHOP\nDate: 13/04/2026\nTotal 10.00", false).dates[0].date).to.equal("2026-04-13");
    expect(parse("SHOP\nDate: 04/13/2026\nTotal 10.00", true).dates[0].date).to.equal("2026-04-13");
  });

  it("rejects impossible, far-future and far-past dates", () => {
    expect(parse("SHOP\nDate: 31/02/2026\nTotal 10.00").dates).to.deep.equal([]);
    expect(parse("SHOP\nDate: 25/12/2027\nTotal 10.00").dates).to.deep.equal([]);
    expect(parse("SHOP\nDate: 05/05/2001\nTotal 10.00").dates).to.deep.equal([]);
  });

  it("prefers the bill date over a due or expiry date", () => {
    const bill = parse("POWER CO\nDue Date 20/12/2026\nBill Date 05/12/2026\nTotal Amount 1,200.00");
    expect(bill.dates[0].date).to.equal("2026-12-05");
  });
});

describe("bill parser: merchant and refunds", () => {
  it("takes the shop name from the top and tidies shouting capitals", () => {
    expect(parse(SUPERMARKET).merchant).to.equal("D Mart");
    expect(parse(RESTAURANT).merchant).to.equal("The Bombay Canteen");
    expect(parse(CAFE).merchant).to.equal("Cafe Coffee Day");
    expect(parse(PHARMACY).merchant).to.equal("Apollo Pharmacy");
    expect(parse("KFC\nTotal 400.00").merchant).to.equal("KFC");
  });

  it("prefers a labelled merchant", () => {
    expect(parse(FOOD_APP).merchant).to.equal("Truffles Restaurant");
  });

  it("skips headers, addresses and contact lines", () => {
    const bill = parse("TAX INVOICE\nOriginal for Recipient\n12, MG Road, Pune 411001\nwww.shop.com\nGreen Basket Organics\nTotal 90.00");
    expect(bill.merchant).to.equal("Green Basket Organics");
  });

  it("flags credit notes as refunds and drafts them as income", () => {
    const text = "FASHION HUB\nCREDIT NOTE\nDate 10/12/2026\nTotal 450.00";
    expect(parse(text).isRefund).to.equal(true);
    const { draft } = billToDraft(text, { now });
    expect(draft?.type).to.equal("income");
    expect(draft?.amount).to.equal(450);
    expect(parse(SUPERMARKET).isRefund).to.equal(false);
  });
});

describe("bill to draft", () => {
  it("fills amount, date, merchant and a category from the bill", () => {
    const { draft, bill } = billToDraft(CAFE, { now });
    expect(draft).to.include({ type: "expense", amount: 335, date: "2026-12-10", counterParty: "Cafe Coffee Day" });
    expect(draft?.category).to.equal("Food & Dining");
    expect(draft?.categorySource).to.equal("keywords");
    expect(bill.confidence).to.equal("high");
  });

  it("does not file a bill under 'Bills & Utilities' just because the header says BILL", () => {
    const { draft } = billToDraft("D MART\nTAX INVOICE / BILL\nDate 05/12/2026\nNet Payable 706.00", { now });
    expect(draft?.category).to.not.equal("Bills & Utilities");
  });

  it("guesses fuel and pharmacy categories from the text", () => {
    expect(billToDraft(FUEL, { now }).draft?.category).to.equal("Transportation");
    expect(billToDraft(PHARMACY, { now }).draft?.category).to.equal("Healthcare");
    expect(billToDraft(FOOD_APP, { now }).draft?.category).to.equal("Food & Dining");
  });

  it("uses a remembered merchant rule before keywords", () => {
    const { draft } = billToDraft(CAFE, { now, rules: { "cafe coffee day": "Entertainment" } });
    expect(draft?.category).to.equal("Entertainment");
    expect(draft?.categorySource).to.equal("memory");
  });

  it("falls back to today when no date can be read", () => {
    const { draft } = billToDraft("SHOP\nTotal 120.00", { now });
    expect(draft?.date).to.equal("2026-12-12");
  });

  it("leaves the category empty when nothing matches, for the user to pick", () => {
    const { draft } = billToDraft("ACME TRADERS\nDate 01/12/2026\nTotal 999.00", { now });
    expect(draft?.category).to.equal("");
    expect(draft?.categorySource).to.equal("none");
  });
});
