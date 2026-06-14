describe("Learning Tracker", () => {
  const testUser = {
    email: "learning-test@example.com",
    name: "Learning Tester",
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

  it("should add a course by expanding platform suggestions and clicking a chip", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("React Mastery");
    cy.contains("Show suggestions").first().click();
    cy.contains("Udemy").click();
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^Courses/).click();
    cy.contains("React Mastery").should("be.visible");
  });

  it("should add a course with a custom platform typed manually", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="Enter value..."]').first().type("My Custom Academy");
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Custom Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^Courses/).click();
    cy.contains("Custom Course").should("be.visible");
    cy.contains("My Custom Academy").should("be.visible");
  });

  it("should add a book", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get("button").contains("Book").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Clean Code");
    cy.get('input[placeholder="Author name"]').type("Robert C. Martin");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^Books/).click();
    cy.contains("Clean Code").should("be.visible");
  });

  it("should add a skill practice item", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get("button").contains("Skill Practice").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Guitar");
    cy.get('input[placeholder="Enter value..."]').eq(0).type("Self-taught");
    cy.get('input[placeholder="Enter value..."]').eq(1).type("Beginner");
    cy.get('input[placeholder="Enter value..."]').eq(2).type("Daily");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^Skills/).click();
    cy.contains("Guitar").should("be.visible");
  });

  it("should show duplicate error when adding a duplicate course", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Duplicate Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Duplicate Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains("A similar learning item already exists").should("exist");
  });

  it("should update a course to completed and verify status badge", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Complete Me");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains("Complete Me").click();
    cy.contains("Progress & Notes").click();
    cy.get('#status').click();
    cy.get('[role="option"]').contains("completed").click();
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains("Completed").should("be.visible");
  });

  it("should delete a learning item", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Delete Me");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains("Delete Me").should("be.visible");
    cy.get('[data-cy="learning-delete-trigger"]').first().click();
    cy.get('[data-cy="learning-confirm-delete"]').click();

    cy.contains("Delete Me").should("not.exist");
  });

  it("should show correct item count in All tab after creation", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Count Test Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^All/).should("contain", "1");
    cy.contains(/^Courses/).should("contain", "1");
  });

  it("should filter by tab (e.g. Certifications)", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get("button").contains("Certification").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type(
      "AWS Cloud Practitioner",
    );
    cy.contains("Progress & Notes").click();
    cy.get('#status').click();
    cy.get('[role="option"]').contains("planning").click();
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^Certs/).click();
    cy.contains("AWS Cloud Practitioner").should("be.visible");
  });

  it("should show updated count in All tab after adding multiple items of different types", () => {
    createUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("C1");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");

    cy.get("button").contains("Add Item").click();
    cy.get("button").contains("Book").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("B1");
    cy.get('input[placeholder="Author name"]').type("Author");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^All/).should("contain", "2");
  });
});
