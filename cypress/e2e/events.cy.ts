import { clearIDB, createAndLoginUser, putRecord } from "../support/constants";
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

    cy.get('[data-cy="events-add-button"]').click();
    cy.get('[data-cy="event-title-input"]').type("Conference 2026");
    setDateInput("event-start-date-input", "2026-06-15");
    cy.get('[data-cy="event-save-button"]').click();

    // Resubmitting the same title/date (case-insensitive) should correct the
    // existing event instead of being blocked as a duplicate.
    cy.get('[data-cy="events-add-button"]').click();
    cy.get('[data-cy="event-title-input"]').type("CONFERENCE 2026");
    setDateInput("event-start-date-input", "2026-06-15");
    cy.get('[data-cy="event-save-button"]').click();

    cy.contains("Record Updated").should("be.visible");
  });

  it("should create a new event with valid details", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.get('[data-cy="events-add-button"]').click();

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
    cy.get('[data-cy="events-tab-past"]').click();
    cy.contains("Summer Festival").should("exist");
  });

  it("should disable the save button when required fields are missing, without showing a premature error", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.get('[data-cy="events-add-button"]').click();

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

    cy.get('[data-cy="events-add-button"]').click();
    cy.get('[data-cy="event-title-input"]').type("Date Test Event");
    setDateInput("event-start-date-input", "2026-12-31");
    setDateInput("event-end-date-input", "2026-12-01");

    cy.contains("End date cannot be before start date").should("be.visible");
    cy.get('[data-cy="event-save-button"]').should("be.disabled");
  });

  it("should edit an existing event", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.get('[data-cy="events-add-button"]').click();
    cy.get('[data-cy="event-title-input"]').type("Original Event");
    setDateInput("event-start-date-input", "2026-05-01");
    cy.get('[data-cy="event-save-button"]').click();

    // 2026-05-01 is in the past — switch to Past tab to see it
    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    cy.get('[data-cy="events-tab-past"]').click();
    cy.contains("Original Event").should("exist");
    cy.get('[data-cy="event-edit-trigger"]').first().scrollIntoView().click({ force: true });
    cy.get('[data-cy="event-title-input"]').clear().type("Updated Event");
    cy.get('[data-cy="event-save-button"]').click();

    // The tracker resets to its default "Upcoming" tab after the edit
    // dialog closes, and this event's date is in the past — switch back to
    // "Past" to see it.
    cy.get('[data-cy="events-tab-past"]').click();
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

    cy.get('[data-cy="events-add-button"]').click();
    cy.get('[data-cy="event-title-input"]').type("Today Checkpoint");
    setDateInput("event-start-date-input", todayKey);
    cy.get('[data-cy="event-save-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/events");

    // Only the open tab is rendered, so each tab's rows are its own.
    cy.get('[data-cy="event-row"]').should("have.length", 1).and("contain", "Today Checkpoint").and("contain", "Today");
    cy.get('[data-cy="events-tab-past"]').click();
    cy.contains("No past events").should("exist");
    cy.get('[data-cy="event-row"]').should("not.exist");
  });

  it("should expose ARIA state on the Start/End Date pickers instead of color alone", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.get('[data-cy="events-add-button"]').click();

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

    cy.get('[data-cy="events-add-button"]').click();
    cy.get('[data-cy="event-title-input"]').type("Abandoned Event");
    cy.get('[data-cy="dialog-close-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    cy.contains("Abandoned Event").should("not.exist");
  });

  it("shows an event as a row, and deletes it from its pop-up", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.get('[data-cy="events-add-button"]').click();
    cy.get('[data-cy="event-title-input"]').type("Ledger Event");
    setDateInput("event-start-date-input", "2027-05-01");
    cy.get('[data-cy="event-save-button"]').click();

    cy.get('[data-cy="event-row"]').should("contain", "Ledger Event").and("contain", "Personal").and("contain", "1 May");
    cy.get('[data-cy="event-edit-trigger"]').should("have.attr", "aria-label", "Edit Ledger Event").click();
    cy.get('[data-cy="event-delete-trigger"]').click();
    cy.get('[data-cy="event-confirm-delete"]').click();
    cy.contains("Event deleted").should("be.visible");
    cy.get('[data-cy="event-row"]').should("not.exist");
  });

  it("shows a saved event that has no tags or impact level", () => {
    createAndLoginUser(testUser);
    const now = Date.now();
    putRecord("PulseFinanceDB", "events", {
      id: "bare-event",
      userEmail: testUser.email,
      title: "Bare event",
      category: "personal",
      startDate: "2030-01-01",
      createdAt: now,
      updatedAt: now,
      deleted: false,
    });
    cy.visit("/events");

    cy.get('[data-cy="event-edit-trigger"]').click();
    cy.get('[data-cy="event-title-input"]').should("have.value", "Bare event");
  });

  describe("Reminders", () => {
    const dayKey = (offsetDays: number) => {
      const d = new Date();
      d.setDate(d.getDate() + offsetDays);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };

    const pickOffset = (row: number, label: string) => {
      cy.get('[data-cy="event-reminder-offset"]').eq(row).click({ force: true });
      cy.get('[role="option"]').contains(label).click({ force: true });
    };

    it("adds a start time and several reminders, each with its own note, and shows them on the card", () => {
      createAndLoginUser(testUser);
      cy.visit("/events");

      cy.get('[data-cy="events-add-button"]').click();
      cy.get('[data-cy="event-title-input"]').type("Flight to Goa");
      setDateInput("event-start-date-input", dayKey(10));

      // The first reminder defaults to "At time of event"; the second must pick a different lead time.
      cy.get('[data-cy="event-reminder-add"]').click();
      cy.get('[data-cy="event-reminder-add"]').click();
      cy.get('[data-cy="event-reminder-row"]').should("have.length", 2);
      cy.get('[data-cy="event-reminder-note"]').eq(0).type("Check in online");
      cy.get('[data-cy="event-reminder-note"]').eq(1).type("Leave for the airport");
      pickOffset(0, "1 day before");
      cy.get('[data-cy="event-reminder-note"]').eq(0).should("have.value", "Check in online");
      cy.get('[data-cy="event-reminder-note"]').eq(1).should("have.value", "Leave for the airport");

      cy.get('[data-cy="event-save-button"]').click();
      cy.contains("Event added").should("be.visible");

      cy.get('[data-cy="events-tab-upcoming"]').click();
      cy.contains("Flight to Goa").should("exist");
      cy.get('[data-cy="event-card-reminders"]').first().should("have.attr", "aria-label", "2 reminders");
    });

    it("lets a reminder be removed when editing, and keeps the other one", () => {
      createAndLoginUser(testUser);
      cy.visit("/events");

      cy.get('[data-cy="events-add-button"]').click();
      cy.get('[data-cy="event-title-input"]').type("Dentist");
      setDateInput("event-start-date-input", dayKey(5));
      cy.get('[data-cy="event-reminder-add"]').click();
      cy.get('[data-cy="event-reminder-add"]').click();
      cy.get('[data-cy="event-save-button"]').click();
      cy.contains("Event added").should("be.visible");

      cy.get('[data-cy="events-tab-upcoming"]').click();
      cy.get('[data-cy="event-edit-trigger"]').first().scrollIntoView().click({ force: true });
      cy.get('[data-cy="event-reminder-row"]').should("have.length", 2);
      cy.get('[data-cy="event-reminder-remove"]').first().click();
      cy.get('[data-cy="event-reminder-row"]').should("have.length", 1);
      cy.get('[data-cy="event-save-button"]').click();
      cy.contains("Event updated").should("be.visible");

      cy.get('[data-cy="events-tab-upcoming"]').click();
      cy.get('[data-cy="event-card-reminders"]').first().should("have.attr", "aria-label", "1 reminder");
    });

    it("stops offering lead times that are already used", () => {
      createAndLoginUser(testUser);
      cy.visit("/events");

      cy.get('[data-cy="events-add-button"]').click();
      cy.get('[data-cy="event-reminder-add"]').click();
      cy.get('[data-cy="event-reminder-add"]').click();
      // Row 2 can't pick row 1's lead time ("At time of event").
      cy.get('[data-cy="event-reminder-offset"]').eq(1).click({ force: true });
      cy.get('[role="option"]').contains("At time of event").should("not.exist");
    });

    it("puts a due reminder in the notification center, with its note", () => {
      createAndLoginUser(testUser);
      cy.visit("/events");

      // The event is tomorrow (09:00 when no time is set) and the reminder is a week ahead of it, so
      // it is already due; the check runs on every app load.
      cy.get('[data-cy="events-add-button"]').click();
      cy.get('[data-cy="event-title-input"]').type("Passport renewal");
      setDateInput("event-start-date-input", dayKey(1));
      cy.get('[data-cy="event-reminder-add"]').click();
      // Type the note first: the select hands focus back to its trigger as it closes.
      cy.get('[data-cy="event-reminder-note"]').first().type("Bring two photos");
      pickOffset(0, "1 week before");
      cy.get('[data-cy="event-reminder-note"]').first().should("have.value", "Bring two photos");
      cy.get('[data-cy="event-save-button"]').click();
      cy.contains("Event added").should("be.visible");

      cy.reload();
      cy.visit("/notifications");
      cy.contains("Event reminder", { timeout: 10000 }).should("exist");
      cy.contains("Passport renewal").should("exist");
      cy.contains("Bring two photos").should("exist");
    });
  });
});
