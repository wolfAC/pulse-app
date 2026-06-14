describe("Habits Management", () => {
  const testUser = {
    email: "habits-test@example.com",
    name: "Habits Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onupgradeneeded = (event) => {
          (event.target as IDBOpenDBRequest).transaction?.abort();
        };
        req.onsuccess = () => {
          const db = req.result;
          const names = Array.from(db.objectStoreNames);
          if (!names.length) { db.close(); resolve(); return; }
          const tx = db.transaction(names, "readwrite");
          names.forEach((n) => tx.objectStore(n).clear());
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => { db.close(); resolve(); };
        };
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
    cy.reload();
  });

  function createUser(user: typeof testUser) {
    cy.visit("/onboarding");
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-name-input"]').type(user.name);
    cy.get('[data-cy="onboarding-email-input"]').type(user.email);
    cy.get('[data-cy="onboarding-pin-input"]').type(user.pin);
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.clearLocalStorage();
    cy.wait(50);
    cy.clearLocalStorage();
    cy.visit("/login");
    cy.get('[data-cy="login-email-input"]').should("have.value", user.email);
    cy.get('[data-cy="login-pin-input"]').type(user.pin);
    cy.get('[data-cy="login-submit-button"]').click();
    cy.url().should("eq", Cypress.config().baseUrl + "/");
    cy.window().then((win) => {
      try {
        const stored = JSON.parse(win.localStorage.getItem("persist:pulse-app") || "{}");
        const app = JSON.parse(stored.app || "{}");
        app.premiumPopupDismissedAt = Date.now();
        stored.app = JSON.stringify(app);
        win.localStorage.setItem("persist:pulse-app", JSON.stringify(stored));
      } catch (_) { /* ignore */ }
    });
  }

  it("should create a daily habit", () => {
    createUser(testUser);
    cy.visit("/habits");

    cy.get('[data-cy="habits-add-button"]').click();
    cy.get('[data-cy="habit-name-input"]').type("Daily Reading");
    cy.get('[data-cy="habit-submit-button"]').click();

    cy.contains("Daily Reading").should("be.visible");
  });

  it("should create a custom frequency habit (Mon/Wed/Fri)", () => {
    createUser(testUser);
    cy.visit("/habits");

    cy.get('[data-cy="habits-add-button"]').click();
    cy.get('[data-cy="habit-name-input"]').type("Gym Session");

    cy.get('button[role="combobox"]').first().click();
    cy.get('[role="option"]').contains("Custom Days").click();

    cy.contains("label", "Mon").prev().click();
    cy.contains("label", "Wed").prev().click();
    cy.contains("label", "Fri").prev().click();

    cy.get('[data-cy="habit-submit-button"]').click();

    cy.contains(/^Active/).click();
    cy.contains("Gym Session").should("be.visible");
  });

  it("should check-in to a habit and mark it done", () => {
    createUser(testUser);
    cy.visit("/habits");

    cy.get('[data-cy="habits-add-button"]').click();
    cy.get('[data-cy="habit-name-input"]').type("Water Intake");
    cy.get('[data-cy="habit-submit-button"]').click();

    cy.get('[data-cy="habit-checkin-button"]').first().click();
    // After check-in, habit is removed from Today tab — count drops to 0
    cy.contains(/^Today \(0\)/).should("be.visible");
  });

  it("should delete a habit", () => {
    createUser(testUser);
    cy.visit("/habits");

    cy.get('[data-cy="habits-add-button"]').click();
    cy.get('[data-cy="habit-name-input"]').type("Habit to Delete");
    cy.get('[data-cy="habit-submit-button"]').click();

    cy.get('[data-cy="habit-delete-trigger"]').first().click();
    cy.get('[data-cy="habit-confirm-delete"]').click();

    cy.contains("Habit to Delete").should("not.exist");
  });

  it("should archive a habit and show it in Archived tab", () => {
    createUser(testUser);
    cy.visit("/habits");

    cy.get('[data-cy="habits-add-button"]').click();
    cy.get('[data-cy="habit-name-input"]').type("Old Habit");
    cy.get('[data-cy="habit-submit-button"]').click();

    cy.get('[data-cy="habit-edit-trigger"]').first().click();
    cy.get('button[role="checkbox"]#isArchived').click();
    cy.get('[data-cy="habit-submit-button"]').click();

    cy.contains(/^Archived/).click();
    cy.contains("Old Habit").should("exist");
  });
});
