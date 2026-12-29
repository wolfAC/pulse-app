/** "2026-12-30" → "30 December". */
export const dayMonth = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

/** "2027-01-05" → "5 January 2027". */
export const fullDate = (date: string) => `${dayMonth(date)} ${date.slice(0, 4)}`;

/** "2026-12" → "December". */
export const monthName = (month: string) => new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long" });

export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
