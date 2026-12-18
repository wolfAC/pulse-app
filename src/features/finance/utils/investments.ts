/**
 * Money put into savings and investments (SIPs, mutual funds, stocks, FDs, gold, NPS...).
 * One consolidated expense category, so it can be budgeted like any other and the
 * analytics can count it as saved instead of spent.
 *
 * (The income category "Investments" is different: returns and dividends coming in.)
 */
export const INVESTMENT_CATEGORY = "Savings & Investments";

export const INVESTMENT_NAME = INVESTMENT_CATEGORY;

export const isInvestment = (t: { type: string; category?: string }) =>
  t.type === "expense" && t.category === INVESTMENT_CATEGORY;
