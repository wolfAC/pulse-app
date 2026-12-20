import { clearIDB, createAndLoginUser } from "../support/constants";
describe("Notifications Center", () => {
  const testUser = {
    email: "notify-test@example.com",
    name: "Notify Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("should create, mark as read, and delete a notification", () => {
    createAndLoginUser(testUser);
    // Analytics worker creates PULSE Insight notifications on dashboard mount.
    // Wait for it to cache them, then clear notifications so the empty state shows.
    cy.wait(1000);
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const names = Array.from(db.objectStoreNames);
          if (!names.includes("notifications")) { db.close(); resolve(); return; }
          const tx = db.transaction(["notifications"], "readwrite");
          tx.objectStore("notifications").clear();
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => { db.close(); resolve(); };
        };
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
    cy.visit("/notifications");

    // The empty state button is only visible when no notifications exist
    cy.get('[data-cy="create-test-notification"]', { timeout: 8000 }).click({ force: true });

    // Notification should appear in the list
    cy.contains("Test Notification").should("be.visible");
    cy.contains("This is a test of the notification system!").should("be.visible");

    // The unread badge in the header should show 1 unread
    cy.contains(/1 unread/).should("be.visible");

    // Timeline item: relative time on the title row, text-link actions below
    cy.contains('[data-cy="notification-card"]', "Test Notification").within(() => {
      cy.get("time").should("be.visible").and("contain", "ago");
      cy.get('[data-cy="mark-as-read-button"]').should("contain", "Mark read");
      // Ledger alert row: soft "Unread" pill and real 44px buttons
      cy.get('[data-cy="notification-unread"]').should("contain", "Unread");
      // h-11 = 44px; the app UI scale (95% by default) renders it at ~41.8px.
      cy.get('[data-cy="mark-as-read-button"]').invoke("outerHeight").should("be.gte", 40);
      cy.get('[data-cy="delete-notification-button"]').should("contain", "Dismiss");
    });
    cy.get('[data-cy="notification-unread"]').should("have.length.at.least", 1);

    // The sticky date header is frosted glass over the scrolling list
    cy.get('[data-cy="notification-card"]').first().parent().prev().should("have.class", "glass");

    // Test mark as read
    cy.get('[data-cy="mark-as-read-button"]').first().click();

    // After marking as read, the mark-as-read button should no longer be visible
    cy.contains('[data-cy="notification-card"]', "Test Notification")
      .find('[data-cy="notification-unread"]')
      .should("not.exist");
    // and the unread badge should disappear
    cy.get('[data-cy="mark-as-read-button"]').should("not.exist");
    cy.contains(/\d+ unread/).should("not.exist");

    // Test delete — scope to the specific card to avoid hitting analytics notifications
    cy.contains('[data-cy="notification-card"]', "Test Notification")
      .find('[data-cy="delete-notification-button"]')
      .should("have.attr", "aria-label", "Dismiss notification")
      .click();

    // Delete requires confirmation via the shared AlertDialog — card should still exist until confirmed
    cy.contains("Delete notification?").should("be.visible");
    cy.get('[data-cy="notification-card"]').should("exist");
    cy.get('[data-cy="confirm-delete-notification-button"]').click();

    // After deletion, all notification cards should be gone
    // (Note: the empty-state button is also labeled "Test Notification" — check cards, not text)
    cy.get('[data-cy="notification-card"]').should("not.exist");
  });

  it("should mark all notifications as read", () => {
    createAndLoginUser(testUser);
    cy.wait(1000);
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const names = Array.from(db.objectStoreNames);
          if (!names.includes("notifications")) { db.close(); resolve(); return; }
          const tx = db.transaction(["notifications"], "readwrite");
          tx.objectStore("notifications").clear();
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => { db.close(); resolve(); };
        };
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
    cy.visit("/notifications");

    // Create a test notification via the empty state button
    cy.get('[data-cy="create-test-notification"]', { timeout: 8000 }).click({ force: true });

    // Unread badge should show 1 unread
    cy.contains(/1 unread/).should("be.visible");

    // Mark all as read button should be enabled
    cy.get('[data-cy="mark-all-as-read-button"]').should("not.be.disabled").click();

    // After marking all as read, the unread badge should disappear
    cy.contains(/\d+ unread/).should("not.exist");

    // The mark-as-read button on the card should no longer exist
    cy.get('[data-cy="mark-as-read-button"]').should("not.exist");
  });

  it("should resolve a global search deep-link to the inbox instead of a dead route", () => {
    createAndLoginUser(testUser);

    // Global Search sends notification hits to `/notifications?open=<id>`.
    // The page then re-navigates internally via MODULE_MODAL_PATH — notifications
    // have no standalone detail route, so it must land back on the plain inbox
    // instead of the non-existent `/notifications/notification/<id>` route.
    cy.visit("/notifications?open=some-notification-id");

    cy.location("pathname", { timeout: 8000 }).should("eq", "/notifications");
    cy.contains("Notifications").should("be.visible");
    cy.contains("Manage your alerts and system reminders.").should("be.visible");
    cy.contains("This page could not be found").should("not.exist");
  });
});
