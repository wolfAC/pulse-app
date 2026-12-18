import { TransactionType } from "@/db/entities";

// Must match exactly what's in categories[] in finance.ts
const EXPENSE_RULES: { pattern: RegExp; category: string }[] = [
  // First, so "EMI" or "loan" wins over generic words such as "bill" or "store" in the same text.
  {
    pattern:
      /\b(emi|loans?|instal?lments?|mortgage|bajaj\s?fin(serv|ance)|home\s?loan|car\s?loan|slice|kredit\s?bee|smfg|sumitomo\s?mitsui|payu\s?finance|money\s?view|fibe|early\s?salary|lazypay|mpokket|stashfin|kissht|true\s?balance|navi\s?(finserv|fin|loan)|nbfc|finserv|capital\s?first|hdb\s?financial|muthoot|manappuram|home\s?credit|fullerton|indiabulls)\b/i,
    category: "EMI & Loans",
  },
  // Money put away rather than spent. After loans, before the generic words below.
  {
    pattern:
      /\b(sip|mutual\s?funds?|zerodha|groww|upstox|kite|coin|smallcase|indmoney|et\s?money|paytm\s?money|angel\s?(one|broking)|demat|nps|ppf|sgb|sovereign\s?gold|digital\s?gold|gold\s?(bees|etf)|fixed\s?deposit|recurring\s?deposit|bonds?|stocks?|shares?|etf|nifty|elss)\b/i,
    category: "Savings & Investments",
  },
  {
    pattern:
      /swiggy|zomato|food|restaurant|cafe|bakery|hotel|eat|pizza|burger|domino/i,
    category: "Food & Dining",
  },
  {
    pattern:
      /uber|ola|rapido|metro|bus|cab|fuel|petrol|diesel|fastag|toll|railway|railways|uts|train|cumta/i,
    category: "Transportation",
  },
  {
    pattern:
      /amazon(?!.*pay later)|flipkart|myntra|meesho|ajio|nykaa|mall|mart|store|shopping/i,
    category: "Shopping",
  },
  {
    pattern: /netflix|spotify|hotstar|prime|youtube|movie|cinema|pvr|inox/i,
    category: "Entertainment",
  },
  {
    pattern:
      /tangedco|electricity|power|bsnl|jio|airtel|sun direct|recharge|broadband|wifi|internet|bill|utility|postpaid|prepaid|water|gas/i,
    category: "Bills & Utilities",
  },
  {
    pattern: /hospital|clinic|pharmacy|medicine|doctor|health|apollo|medplus/i,
    category: "Healthcare",
  },
  {
    pattern: /school|college|university|course|udemy|coursera|fee|tuition/i,
    category: "Education",
  },
  {
    pattern: /irctc|makemytrip|goibibo|airbnb|flight|hotel|travel/i,
    category: "Travel",
  },
  {
    pattern: /salon|spa|grooming|haircut|beauty|personal care/i,
    category: "Personal Care",
  },
];

const INCOME_RULES: { pattern: RegExp; category: string }[] = [
  { pattern: /salary|payroll|stipend|wages/i, category: "Salary" },
  { pattern: /freelance|invoice|client|project/i, category: "Freelance" },
  {
    pattern: /dividend|interest|mutual|stock|investment|returns/i,
    category: "Investments",
  },
  { pattern: /gift|reward|cashback|bonus/i, category: "Gifts" },
];

export function mapCategory(
  type: TransactionType,
  counterParty: string,
  details: string,
): string {
  const haystack = `${counterParty} ${details}`;

  if (type === "income") {
    for (const { pattern, category } of INCOME_RULES) {
      if (pattern.test(haystack)) return category;
    }
    return "Other Income";
  }

  for (const { pattern, category } of EXPENSE_RULES) {
    if (pattern.test(haystack)) return category;
  }
  return "Other";
}
