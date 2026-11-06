import { clearIDB, createAndLoginUser } from "../support/constants";
describe("Learning Tracker", () => {
  const testUser = {
    email: "learning-test@example.com",
    name: "Learning Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("should add a course by expanding platform suggestions and clicking a chip", () => {
    createAndLoginUser(testUser);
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
    createAndLoginUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="Enter value..."]').first().type("My Custom Academy");
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Custom Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^Courses/).click();
    // TabbedCarousel keeps every panel mounted; scope to the visible one
    cy.get("h3:visible").contains("Custom Course").should("exist");
    cy.get("span:visible").contains("My Custom Academy").should("exist");
  });

  it("should add a book", () => {
    createAndLoginUser(testUser);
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
    createAndLoginUser(testUser);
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
    cy.contains("Guitar").should("exist");
  });

  it("should show duplicate error when adding a duplicate course", () => {
    createAndLoginUser(testUser);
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
    createAndLoginUser(testUser);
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
    // Clean-bar card: single progressbar, full once completed
    cy.contains(/^Courses/).click();
    cy.contains("h3:visible", "Complete Me")
      .closest('[role="button"]')
      .find('[role="progressbar"]')
      .should("have.attr", "aria-valuenow", "100");
  });

  it("should save and pre-fill progress fields (rating, total hours) when re-editing a course", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Progress Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains("Progress Course").click();
    cy.contains("Progress & Notes").click();

    // Fixed: rating was defined on the schema for course/book/video/workshop/
    // research but never rendered anywhere in the form.
    cy.get("#rating").click();
    cy.get('[role="option"]').contains("4 stars").click();
    cy.get('input[placeholder="e.g. 20"]').type("20");
    cy.get('input[placeholder="e.g. 5"]').type("8");
    cy.get('[data-cy="learning-save-button"]').click();

    // Fixed: defaultValues never included totalHours/completedHours/rating,
    // so re-opening an existing course for edit always showed these blank
    // regardless of what was saved.
    cy.contains("Progress Course").click();
    cy.contains("Progress & Notes").click();
    cy.get("#rating").contains("4 stars").should("be.visible");
    cy.get('input[placeholder="e.g. 20"]').should("have.value", "20");
    cy.get('input[placeholder="e.g. 5"]').should("have.value", "8");
  });

  it("should expose Duration/Watched progress fields for a Video item", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get("button").contains("Video").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("React Conf Talk");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains("React Conf Talk").click();
    cy.contains("Progress & Notes").click();
    cy.get('input[placeholder="e.g. 45"]').type("60");
    cy.get('input[placeholder="e.g. 20"]').type("60");
    cy.get('[data-cy="learning-save-button"]').click();
    cy.url().should("include", "/learning");
  });

  it("should delete a learning item", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Delete Me");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains("Delete Me").should("be.visible");
    cy.get('[data-cy="learning-delete-trigger"]').first().click();
    cy.get('[data-cy="learning-confirm-delete"]').click();

    // Feedback: delete success toast
    cy.contains("Learning item deleted").should("be.visible");
    cy.contains("Delete Me").should("not.exist");
  });

  it("should show correct item count in Active tab after creation", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Count Test Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^Active/).should("contain", "1");
    cy.contains(/^Courses/).should("contain", "1");
    cy.contains(/^All\b/).should("not.exist");
  });

  it("should filter by tab (e.g. Certifications)", () => {
    createAndLoginUser(testUser);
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
    cy.contains("AWS Cloud Practitioner").should("exist");
  });

  it("should add a problem-solving item with a difficulty selected", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.contains("View more").click();
    cy.get("button").contains("Problem Solving").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Two Sum");
    cy.get('#difficulty').click();
    cy.get('[role="option"]').contains("Hard").click();
    cy.get('[data-cy="learning-save-button"]').should("not.be.disabled");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.contains(/^Problems/).click();
    cy.contains("Two Sum").should("be.visible");
  });

  it("should show updated count in Active tab after adding multiple items of different types", () => {
    createAndLoginUser(testUser);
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
    cy.contains(/^Active/).should("contain", "2");
  });

  it("moves a completed item from Active to Completed", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Finish Me");
    cy.get('[data-cy="learning-save-button"]').click();
    cy.contains(/^Active/).should("contain", "1");

    cy.contains("Finish Me").click();
    cy.contains("Progress & Notes").click();
    cy.get("#status").click();
    cy.get('[role="option"]').contains("completed").click();
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains(/^Active/).should("contain", "0");
    cy.contains(/^Completed/).should("contain", "1").click();
    cy.contains("Finish Me").should("be.visible");
  });

  it("adds the new Podcast, Article and Mentoring types with their own tabs", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    cy.get("button").contains("Add Item").click();
    cy.contains("View more").click();
    cy.get("button").contains("Podcast").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Lex Fridman #400");
    cy.contains("Progress & Notes").click();
    cy.get('input[placeholder="e.g. 60"]').type("120");
    cy.get('input[placeholder="e.g. 25"]').type("30");
    cy.get('[data-cy="learning-save-button"]').click();
    cy.contains(/^Podcasts/).should("contain", "1");
    cy.contains("30 / 120 mins").should("exist");

    cy.contains("Add New").click();
    cy.contains("View more").click();
    cy.get("button").contains("Article").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Understanding RSC");
    cy.get('[data-cy="learning-save-button"]').click();
    cy.contains(/^Articles/).should("contain", "1");

    cy.contains("Add New").click();
    cy.contains("View more").click();
    cy.get("button").contains("Mentoring").click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type("Career Mentorship");
    cy.get('input[placeholder="Mentor\'s name"]').type("Priya");
    cy.get('[data-cy="learning-save-button"]').click();
    cy.contains(/^Mentoring/).should("contain", "1").click();
    cy.get("h3:visible").contains("Career Mentorship").should("exist");
    cy.get("span:visible").contains("Priya").should("exist");
  });
});

// ---------------------------------------------------------------------------
// Fix B4 — Learning solved count
// ---------------------------------------------------------------------------
describe("Fix B4 — Learning solved count", () => {
  const user = {
    email: "audit-b4-learning@example.com",
    name: "Audit B4",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("problem-solving item with status=solved increments Problems tab count to 1", () => {
    createAndLoginUser(user);

    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const now = Date.now();
          const txn = db.transaction("learningItems", "readwrite");
          txn.objectStore("learningItems").add({
            id: `learn-b4-${now}`,
            userEmail: user.email,
            type: "problem-solving",
            title: "Two Sum",
            status: "solved",
            learningKey: `problem-solving::two sum::${now}`,
            difficulty: "easy",
            tags: [],
            notes: "",
            deleted: false,
            createdAt: now,
            updatedAt: now,
            sourceDevice: "web",
            syncVersion: 1,
            syncStatus: "pending",
          });
          txn.oncomplete = () => { db.close(); resolve(); };
          txn.onerror = () => { db.close(); resolve(); };
        };
        req.onerror = () => resolve();
      });
    });

    cy.visit("/learning");
    cy.contains(/^Problems/).should("contain", "1");
    // A solved item counts as completed, not active
    cy.contains(/^Active/).should("contain", "0");
    cy.contains(/^Completed/).should("contain", "1").click();
    cy.get("h3:visible").contains("Two Sum").should("exist");
  });

  it("problem-solving item with default status (todo) appears in Problems tab", () => {
    createAndLoginUser(user);

    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const now = Date.now();
          const txn = db.transaction("learningItems", "readwrite");
          txn.objectStore("learningItems").add({
            id: `learn-b4b-${now}`,
            userEmail: user.email,
            type: "problem-solving",
            title: "Valid Parentheses",
            status: "todo",
            learningKey: `problem-solving::valid parentheses::${now}`,
            difficulty: "medium",
            tags: [],
            notes: "",
            deleted: false,
            createdAt: now,
            updatedAt: now,
            sourceDevice: "web",
            syncVersion: 1,
            syncStatus: "pending",
          });
          txn.oncomplete = () => { db.close(); resolve(); };
          txn.onerror = () => { db.close(); resolve(); };
        };
        req.onerror = () => resolve();
      });
    });

    cy.visit("/learning");
    cy.contains(/^Problems/).click();
    cy.contains("Valid Parentheses").should("exist");
  });
});
