/** Digit grouping for amounts in a currency: 1,00,000 for rupees, 100,000 for the rest. */
export function moneyLocale(currency: string): string {
  return currency === "INR" ? "en-IN" : "en-US";
}

const wholeMoney = (currency: string) =>
  new Intl.NumberFormat(moneyLocale(currency), { style: "currency", currency, maximumFractionDigits: 0 });

/** "₹65,000". */
export function formatWhole(amount: number, currency: string): string {
  return wholeMoney(currency).format(amount);
}

export function currencySymbol(currency: string): string {
  return wholeMoney(currency).formatToParts(0).find((part) => part.type === "currency")?.value ?? currency;
}

/** A round step (1, 2 or 5 and zeros) of at most 1% of `max`: 500 for 65,000. */
export function roundStep(max: number): number {
  const percent = max / 100;
  const zeros = 10 ** Math.floor(Math.log10(percent));
  const lead = [5, 2, 1].find((n) => n * zeros <= percent) ?? 1;
  return Math.max(1, lead * zeros);
}
