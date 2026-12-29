/** The tab of its area that an add or edit page belongs to; pages not listed belong to the first tab. */
const TABS: readonly [prefix: string, tab: string][] = [
  ["/finance/transaction", "transactions"],
  ["/finance/import", "transactions"],
  ["/finance/add", "recurring"],
  ["/finance/recurring", "recurring"],
  ["/finance/loan", "recurring"],
  ["/finance/debt", "recurring"],
  ["/health/workout", "workouts"],
  ["/health/medicine", "medicines"],
];

export const areaTab = (pathname: string): string | undefined =>
  TABS.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1];

/** Where an add or edit page ends when there is nothing to go back to: `/goals/edit/1` ends on `/goals`. */
export function areaHome(pathname: string): string {
  const home = `/${pathname.split("/")[1] ?? ""}`;
  const tab = areaTab(pathname);
  return tab ? `${home}?tab=${tab}` : home;
}
