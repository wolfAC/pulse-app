import { clearIDB, createAndLoginUser } from "../support/constants";
// Every type stands in a strip at the top of the form.
const pickCategory = (label: string) => {
  cy.get('[data-cy^="learning-category-"]').contains(label).click();
};
const openAdd = () => cy.get('[data-cy="learning-add-button"]').click();
const typeTitle = (title: string) => cy.get('[data-cy="learning-title-input"]').type(title);
const openItem = (title: string) => cy.contains('[data-cy="learning-card"] button', title).click();
const tab = (value: string) => cy.get(`[data-cy="learning-tab-${value}"]`);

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

    openAdd();
    typeTitle("React Mastery");
    cy.get('[data-cy="learning-suggest-platform"]').click();
    cy.contains("button", "Udemy").click();
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    tab("course").click();
    cy.contains("React Mastery").should("be.visible");
  });

  it("should add a course with a custom platform typed manually", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    cy.get("#platform").type("My Custom Academy");
    typeTitle("Custom Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    tab("course").click();
    cy.get('[data-cy="learning-title"]').contains("Custom Course").should("exist");
    cy.contains('[data-cy="learning-card"]', "My Custom Academy").should("exist");
  });

  it("should add a book", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    pickCategory("Book");
    typeTitle("Clean Code");
    cy.get('input[placeholder="Author name"]').type("Robert C. Martin");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    tab("book").click();
    cy.contains("Clean Code").should("be.visible");
  });

  it("should add a skill practice item", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    pickCategory("Skill practice");
    typeTitle("Guitar");
    cy.get("#platform").type("Self-taught");
    cy.get("#currentLevel").type("Beginner");
    cy.get("#practiceFrequency").type("Daily");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    tab("skill-practice").click();
    cy.contains("Guitar").should("exist");
  });

  it("should show duplicate error when adding a duplicate course", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    typeTitle("Duplicate Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");

    openAdd();
    typeTitle("Duplicate Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains("A similar learning item already exists").should("exist");
  });

  it("should update a course to completed and verify status badge", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    typeTitle("Complete Me");
    cy.get('[data-cy="learning-save-button"]').click();

    openItem("Complete Me");
    cy.get('#status').click();
    cy.get('[role="option"]').contains("Completed").click();
    cy.get('[data-cy="learning-save-button"]').click();

    // Finished items move to Done, with a full progressbar.
    tab("completed").click();
    cy.contains('[data-cy="learning-card"]', "Complete Me")
      .find('[role="progressbar"]')
      .should("have.attr", "aria-valuenow", "100");
  });

  it("should save and pre-fill progress fields (rating, total hours) when re-editing a course", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    typeTitle("Progress Course");
    cy.get('[data-cy="learning-save-button"]').click();

    openItem("Progress Course");

    // Fixed: rating was defined on the schema for course/book/video/workshop/
    // research but never rendered anywhere in the form.
    cy.get("#rating").click();
    cy.get('[role="option"]').contains("4 stars").click();
    cy.get("#totalHours").type("20");
    cy.get("#completedHours").type("8");
    cy.get('[data-cy="learning-save-button"]').click();

    // Fixed: defaultValues never included totalHours/completedHours/rating,
    // so re-opening an existing course for edit always showed these blank
    // regardless of what was saved.
    openItem("Progress Course");
    cy.get("#rating").scrollIntoView().should("contain", "4 stars").and("be.visible");
    cy.get("#totalHours").should("have.value", "20");
    cy.get("#completedHours").should("have.value", "8");
  });

  it("should expose Duration/Watched progress fields for a Video item", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    pickCategory("Video");
    typeTitle("React Conf Talk");
    cy.get('[data-cy="learning-save-button"]').click();

    openItem("React Conf Talk");
    cy.get("#durationMins").type("60");
    cy.get("#watchedMins").type("60");
    cy.get('[data-cy="learning-save-button"]').click();
    cy.url().should("include", "/learning");
  });

  it("should delete a learning item", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    typeTitle("Delete Me");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.contains("Delete Me").should("be.visible");
    openItem("Delete Me");
    cy.get('[data-cy="learning-delete-trigger"]').click();
    cy.get('[data-cy="learning-confirm-delete"]').click();

    // Feedback: delete success toast
    cy.contains("Learning item deleted").should("be.visible");
    cy.contains("Delete Me").should("not.exist");
  });

  it("lists a new item under All and its type", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    typeTitle("Count Test Course");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.get('[data-cy="learning-card"]').should("have.length", 1);
    tab("course").click();
    cy.get('[data-cy="learning-card"]').should("have.length", 1);
    // A type nobody is learning has no tab.
    tab("book").should("not.exist");
  });

  it("should filter by tab (e.g. Certifications)", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    pickCategory("Certificate");
    typeTitle("AWS Cloud Practitioner");
    cy.get('#status').click();
    cy.get('[role="option"]').contains("Planning").click();
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    tab("certification").click();
    cy.contains("AWS Cloud Practitioner").should("exist");
  });

  it("should add a problem-solving item with a difficulty selected", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    pickCategory("Problem solving");
    typeTitle("Two Sum");
    cy.get('#difficulty').click();
    cy.get('[role="option"]').contains("Hard").click();
    cy.get('[data-cy="learning-save-button"]').should("not.be.disabled");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    tab("problem-solving").click();
    cy.contains("Two Sum").should("be.visible");
  });

  it("lists items of different types under All", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    typeTitle("C1");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");

    openAdd();
    pickCategory("Book");
    typeTitle("B1");
    cy.get('input[placeholder="Author name"]').type("Author");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.url().should("include", "/learning");
    cy.get('[data-cy="learning-card"]').should("have.length", 2);
  });

  it("moves a completed item from All to Done", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    typeTitle("Finish Me");
    cy.get('[data-cy="learning-save-button"]').click();
    cy.get('[data-cy="learning-card"]').should("have.length", 1);

    openItem("Finish Me");
    cy.get("#status").click();
    cy.get('[role="option"]').contains("Completed").click();
    cy.get('[data-cy="learning-save-button"]').click();

    cy.get('[data-cy="learning-card"]').should("not.exist");
    tab("completed").click();
    cy.contains('[data-cy="learning-card"]', "Finish Me").should("be.visible");
  });

  it("adds the new Podcast, Article and Mentoring types with their own tabs", () => {
    createAndLoginUser(testUser);
    cy.visit("/learning");

    openAdd();
    pickCategory("Podcast");
    typeTitle("Lex Fridman #400");
    cy.get("#durationMins").type("120");
    cy.get("#watchedMins").type("30");
    cy.get('[data-cy="learning-save-button"]').click();
    tab("podcast").should("exist");
    cy.contains("30 of 120 mins").should("exist");

    openAdd();
    pickCategory("Article");
    typeTitle("Understanding RSC");
    cy.get('[data-cy="learning-save-button"]').click();
    tab("article").should("exist");

    openAdd();
    pickCategory("Mentoring");
    typeTitle("Career Mentorship");
    cy.get('input[placeholder="Mentor\'s name"]').type("Priya");
    cy.get('[data-cy="learning-save-button"]').click();
    tab("mentoring").click();
    cy.get('[data-cy="learning-title"]').contains("Career Mentorship").should("exist");
    cy.contains('[data-cy="learning-card"]', "Priya").should("exist");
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

  it("problem-solving item with status=solved counts as finished", () => {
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
    // A solved item counts as completed, not active
    cy.get('[data-cy="learning-card"]').should("not.exist");
    tab("completed").click();
    cy.get('[data-cy="learning-title"]').contains("Two Sum").should("exist");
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
    tab("problem-solving").click();
    cy.contains("Valid Parentheses").should("exist");
  });
});
