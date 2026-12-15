/** An amount with its currency symbol, keeping paise (an EMI of 10,416.67 must not show as 10,417). */
export function formatMoney(amount: number, currency = "INR"): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
