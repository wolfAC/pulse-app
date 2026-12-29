// Drives the custom ResponsiveDialog-based pickers in
// src/components/ui/date-filter.tsx and src/components/ui/time-filter.tsx.
// There is no native <input type="date/month/time"> anywhere anymore, so
// every interaction here is a plain click on a real button.
//
// Both date pickers open with a drill-down header: clicking the year label
// shows a 12-year grid (data-year-option), clicking a year drills into a
// 12-month grid (data-month) and, for the full calendar, clicking a month
// drills into a day grid (data-day). Navigating via years first means
// reaching any target date takes a handful of clicks regardless of how far
// it is from today — no need to step month-by-month.

const YEAR_RANGE_SIZE = 12;
const rangeStartFor = (year: number) => Math.floor(year / YEAR_RANGE_SIZE) * YEAR_RANGE_SIZE;

// :is(...) groups the alternatives so a trailing descendant selector applies
// to both — `"A, B C"` is NOT the same as `"(A, B) C"` in plain CSS.
const PICKER_CONTENT = ':is([data-slot="dialog-content"], [data-slot="drawer-content"])';

// Drills the year grid down to a specific year, then leaves the picker
// sitting on the resulting month grid (data-month cells visible).
function drillToYear(targetYear: number) {
  cy.get(`${PICKER_CONTENT} [data-year]`)
    .should("be.visible")
    .invoke("attr", "data-year")
    .then((yearAttr) => {
      const currentYear = Number(yearAttr);
      // Opens the year grid, anchored on whatever range contains the
      // currently-shown year.
      cy.get(`${PICKER_CONTENT} [data-year]`).click();

      const currentRangeStart = rangeStartFor(currentYear);
      const targetRangeStart = rangeStartFor(targetYear);
      const rangeDiff = (targetRangeStart - currentRangeStart) / YEAR_RANGE_SIZE;
      const clicks = Math.abs(rangeDiff);
      const arrow = rangeDiff > 0 ? '[aria-label="Next years"]' : '[aria-label="Previous years"]';
      for (let i = 0; i < clicks; i++) {
        const expectedRangeStart = currentRangeStart + (rangeDiff > 0 ? i + 1 : -(i + 1)) * YEAR_RANGE_SIZE;
        cy.get(arrow).click();
        // Wait for the range-state re-render to land before the next
        // interaction — querying mid-re-render causes "detached from DOM"
        // flakes when chaining find+click too quickly.
        cy.get(`${PICKER_CONTENT} [data-year-option="${expectedRangeStart}"]`).should("exist");
      }
      cy.get(`${PICKER_CONTENT} [data-year-option="${targetYear}"]`).click();
    });
}

// DateFilter variant="month": trigger opens on a 12-month grid; drills up to
// a year grid to jump to the target year, then picks the month.
export function selectMonthYear(triggerSelector: string, monthKey: string) {
  const [targetYear, targetMonth] = monthKey.split("-").map(Number);
  cy.get(triggerSelector).click();
  drillToYear(targetYear);
  cy.get(`${PICKER_CONTENT} [data-month="${targetMonth}"]`).click();
}

// DateFilter variant="full" (default): trigger opens on a day-grid calendar;
// drills up to a year grid to jump to the target year, picks the month, then
// the day.
export function selectFullDate(triggerSelector: string, dateKey: string) {
  const [targetYear, targetMonth, targetDay] = dateKey.split("-").map(Number);
  cy.get(triggerSelector).click();
  drillToYear(targetYear);
  cy.get(`${PICKER_CONTENT} [data-month="${targetMonth}"]`).click();
  cy.get(`${PICKER_CONTENT} [data-day="${targetDay}"]`).click();
}

// TimeFilter: trigger opens a dialog with Hour (data-hour, 1-12), Minute
// (data-minute, 0-59) and Period (a radio with the value "AM" or "PM") columns, confirmed
// via a "Done" button (data-cy="time-picker-done").
export function selectTime(triggerSelector: string, time24: string) {
  const [h24, minute] = time24.split(":").map(Number);
  const hour12 = h24 % 12 || 12;
  const period = h24 >= 12 ? "PM" : "AM";
  cy.get(triggerSelector).click();
  // Hour/minute lists are independently scrollable. A target further down
  // the list is clipped by that overflow before scrolling, so
  // scrollIntoView() must run before the visibility check — checking
  // visibility first inspects the pre-scroll (clipped) position and can
  // report the element as "covered" by whatever sits below the list.
  cy.get(`${PICKER_CONTENT} [data-hour="${hour12}"]`).scrollIntoView().should("be.visible").click();
  cy.get(`${PICKER_CONTENT} [data-minute="${minute}"]`).scrollIntoView().should("be.visible").click();
  cy.get(`${PICKER_CONTENT} button[value="${period}"]`).click();
  cy.get('[data-cy="time-picker-done"]').click();
}
