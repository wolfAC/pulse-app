import { clearIDB, createAndLoginUser } from "../support/constants";
import { selectFullDate } from "../support/date-picker";
describe("Events Management", () => {
  const testUser = {
    email: "events-test@example.com",
    name: "Events Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  const setDateInput = (dataCy: string, value: string) =>
    selectFullDate(`[data-cy="${dataCy}"]`, value);

  it("should update (upsert) an existing event when resubmitted for the same title/date", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Conference 2026");
    setDateInput("event-start-date-input", "2026-06-15");
    cy.get('[data-cy="event-save-button"]').click();

    // Resubmitting the same title/date (case-insensitive) should correct the
    // existing event instead of being blocked as a duplicate.
    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("CONFERENCE 2026");
    setDateInput("event-start-date-input", "2026-06-15");
    cy.get('[data-cy="event-save-button"]').click();

    cy.contains("Record Updated").should("be.visible");
  });

  it("should create a new event with valid details", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();

    cy.get('[data-cy="event-title-input"]').type("Summer Festival");
    cy.get('[data-cy="event-description-input"]').type(
      "Annual summer celebration",
    );
    cy.get('[data-cy="event-category-select"]').click({ force: true });
    cy.get('[role="option"]').contains("Career").click({ force: true });
    setDateInput("event-start-date-input", "2026-07-15");
    setDateInput("event-end-date-input", "2026-07-16");
    cy.get('[data-cy="event-tags-input"]').type("family, party");

    cy.get('[data-cy="event-save-button"]').click();

    // Feedback: create success toast (non-duplicate branch)
    cy.contains("Event added").should("be.visible");
    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    // 2026-07-15 is in the past relative to today — it's filed under Past
    cy.contains(/^Past/).click();
    cy.contains("Summer Festival").should("exist");
  });

  it("should disable the save button when required fields are missing, without showing a premature error", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();

    cy.get('[data-cy="event-save-button"]').should("be.disabled");

    // Emptying a required field keeps Save disabled, but shouldn't nag with
    // an inline error until the user has actually entered something invalid.
    cy.get('[data-cy="event-title-input"]').type(" ").clear();
    cy.contains("Title is required").should("not.exist");
    cy.get('[data-cy="event-save-button"]').should("be.disabled");
  });

  it("should show error when end date is before start date", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Date Test Event");
    setDateInput("event-start-date-input", "2026-12-31");
    setDateInput("event-end-date-input", "2026-12-01");

    cy.contains("End date cannot be before start date").should("be.visible");
    cy.get('[data-cy="event-save-button"]').should("be.disabled");
  });

  it("should edit an existing event", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Original Event");
    setDateInput("event-start-date-input", "2026-05-01");
    cy.get('[data-cy="event-save-button"]').click();

    // 2026-05-01 is in the past — switch to Past tab to see it
    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    cy.contains(/^Past/).click();
    cy.contains("Original Event").should("exist");
    cy.get('[data-cy="event-edit-trigger"]').first().scrollIntoView().click({ force: true });
    cy.get('[data-cy="event-title-input"]').clear().type("Updated Event");
    cy.get('[data-cy="event-save-button"]').click();

    // The tracker resets to its default "Upcoming" tab after the edit
    // dialog closes, and this event's date is in the past — switch back to
    // "Past" to see it.
    cy.contains(/^Past/).click();
    cy.contains("Updated Event").should("exist");
  });

  it("should file an event dated today under Upcoming, not Past", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    // Regression guard: startDate is a bare "YYYY-MM-DD" string. Parsing it
    // with a UTC-anchored `new Date(...)` instead of a local-midnight parse
    // can shift it a day and misfile "today" as Past in timezones behind UTC.
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Today Checkpoint");
    setDateInput("event-start-date-input", todayKey);
    cy.get('[data-cy="event-save-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/events");

    // Assert on the tab count badges rather than tab content: the tabs are
    // rendered inside a swipeable carousel that keeps every panel mounted in
    // the DOM at once (for smooth swiping), so a plain `cy.contains(...)`
    // after clicking a tab can still match text sitting in an
    // off-screen-but-mounted sibling panel. The count badges are computed
    // directly from the same upcomingEvents/pastEvents split under test and
    // aren't subject to that carousel quirk.
    cy.contains(/^Upcoming \(1\)/).should("exist");
    cy.contains(/^Past \(0\)/).should("exist");

    cy.contains(/^Upcoming/).click();
    cy.contains("Today Checkpoint").should("exist");
  });

  it("should expose ARIA state on the Start/End Date pickers instead of color alone", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();

    // Freshly opened End Date picker (no value yet) lands on the current
    // month — today's cell must be identifiable via aria-current, not just
    // the border-primary styling, and no cell should be aria-selected yet.
    const todayDay = new Date().getDate();
    cy.get('[data-cy="event-end-date-input"]').click();
    cy.get(`[data-day="${todayDay}"]`)
      .should("have.attr", "aria-current", "date")
      .and("have.attr", "aria-selected", "false");
    cy.contains("button", "Clear").click();

    // Trigger a validation error (end date before start date) and confirm
    // it's wired to aria-invalid/aria-describedby, not just a visible <p>.
    cy.get('[data-cy="event-title-input"]').type("A11y Date Test");
    setDateInput("event-start-date-input", "2026-12-31");
    setDateInput("event-end-date-input", "2026-12-01");

    cy.contains("End date cannot be before start date").should("be.visible");
    cy.get('[data-cy="event-end-date-input"]')
      .should("have.attr", "aria-invalid", "true")
      .and("have.attr", "aria-describedby", "endDate-error");
    cy.get("#endDate-error").should("have.attr", "role", "alert");
    cy.get('[data-cy="event-start-date-input"]').should(
      "have.attr",
      "aria-invalid",
      "false",
    );

    // Reopening the (valid) Start Date picker: the chosen day must be
    // conveyed via aria-selected, not just the primary-color background.
    cy.get('[data-cy="event-start-date-input"]').click();
    cy.get('[data-day="31"]').should("have.attr", "aria-selected", "true");
  });

  it("should discard an event when the dialog is closed", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Abandoned Event");
    // The add form is a full page with a Back button (no Close).
    cy.get('[data-cy="dialog-back-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    cy.contains("Abandoned Event").should("not.exist");
  });

  it("should show the Ledger event card: neutral pills, impact pill, delete only", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Ledger Event");
    setDateInput("event-start-date-input", "2027-05-01");
    cy.get('[data-cy="event-save-button"]').click();

    cy.contains("Ledger Event").should("exist");
    cy.contains("impact").should("be.visible");
    cy.get('[aria-label="Delete event"]').should("be.visible");
    cy.get('[data-cy="event-edit-trigger"]').first().should("have.attr", "aria-label", "Edit Ledger Event");
    cy.get("svg.lucide-pencil").should("not.exist");
  });
});
