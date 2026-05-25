/**
 * Date and Time Utilities
 */

export const formatToISODate = (date: Date | string | number) => {
  const d = new Date(date);
  return d.toISOString().split("T")[0];
};

export const formatToYearMonth = (date: Date | string | number) => {
  const d = new Date(date);
  return d.toISOString().slice(0, 7);
};

export const getLocalMonthKey = (date: Date | string | number) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export const getYear = (date: Date | string | number) => new Date(date).getFullYear();
export const getMonth = (date: Date | string | number) => new Date(date).getMonth();

export function toTimestamp(date: string, time: string): number {
  if (!date) return +new Date();
  try {
    const timestamp = new Date(`${date} ${time}`).getTime();
    if (isNaN(timestamp)) throw new Error("Invalid Date");
    return timestamp;
  } catch {
    return +new Date();
  }
}
