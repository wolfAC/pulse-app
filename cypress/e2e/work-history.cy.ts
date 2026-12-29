import { clearIDB, createAndLoginUser } from "../support/constants";
import { selectFullDate } from "../support/date-picker";

const user = { email: "work-history@example.com", name: "Work Tester", pin: "123456" };

const importSample = () => {
  cy.get('[data-cy="work-import-button"]').click();
  cy.get('[data-cy="work-file-input"]').selectFile("cypress/fixtures/work-history.ndjson", { force: true });
};

describe("Work history import", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
    cy.visit("/performance");
  });

  it("shows the prompt for the full history and for one day", () => {
    cy.get('[data-cy="work-import-button"]').click();
    cy.get('[data-cy="work-emails"]').type("dev@example.com");
    cy.get('[data-cy="work-prompt"]').should("contain", "dev@example.com").and("contain", "complete history");
    cy.get('[data-cy="work-scope-day"]').click();
    selectFullDate('[data-cy="work-prompt-date"]', "2026-03-02");
    cy.get('[data-cy="work-prompt"]').should("contain", "only the local date 2026-03-02");
  });

  it("imports a file, and importing it again does not duplicate days", () => {
    importSample();
    cy.contains("Work History Imported").should("be.visible");
    cy.contains("Skipped unreadable lines: 4").should("be.visible");
    cy.get('[data-cy="page-lead"]').should("contain", "14 h");
    cy.get('[data-cy="work-overtime"]').should("contain", "6 h");
    cy.get('[data-cy="work-strengths"]').should("contain", "Clear commit messages");
    cy.get('[data-cy="work-day"]').should("have.length", 2);

    importSample();
    cy.get('[data-cy="work-day"]').should("have.length", 2);
    cy.get('[data-cy="page-lead"]').should("contain", "14 h");
  });

  it("rejects a file that is not a work history", () => {
    cy.get('[data-cy="work-import-button"]').click();
    cy.get('[data-cy="work-file-input"]').selectFile(
      { contents: Cypress.Buffer.from('{"a":1}\n'), fileName: "other.ndjson" },
      { force: true },
    );
    cy.contains("Import Failed").should("be.visible");
  });

  it("keeps a work and a personal review on the same day, and a deleted one stays as a tombstone", () => {
    // Wait for the add page to finish closing before the next action, or the click lands mid-transition.
    const save = () => {
      cy.get('[data-cy="review-save-button"]').click();
      cy.get('[data-cy="review-save-button"]').should("not.exist");
      cy.location("pathname").should("eq", "/performance");
    };
    cy.get('[data-cy="performance-add-button"]').click();
    save();
    cy.get('[data-cy="performance-add-button"]').click();
    cy.contains('[data-slot="dialog-content"] button', /^Personal$/).click();
    save();
    cy.get('[data-cy="review-card"]').should("have.length", 2);

    cy.get('[data-cy="review-edit-button"]').first().click();
    cy.get('[data-cy="review-delete-trigger"]').click();
    cy.get('[data-cy="review-confirm-delete"]').click();
    cy.get('[data-cy="review-card"]').should("have.length", 1);
    cy.window().then(
      (win) =>
        new Cypress.Promise<{ deleted?: boolean; updatedAt?: number }[]>((resolve) => {
          win.indexedDB.open("PulseFinanceDB").onsuccess = (event) => {
            const db = (event.target as IDBOpenDBRequest).result;
            const all = db.transaction("reviews").objectStore("reviews").getAll();
            all.onsuccess = () => {
              db.close();
              resolve(all.result);
            };
          };
        }),
    ).then((rows) => {
      const reviews = rows as { deleted?: boolean }[];
      expect(reviews).to.have.length(2);
      expect(reviews.filter((r) => r.deleted)).to.have.length(1);
    });
  });
});
