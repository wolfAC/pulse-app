import { aiMemoryRepo } from "../../src/repositories/aiMemoryRepo";
import { E2E_PREMIUM_KEY } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const testUser = { email: "category-rules@example.com", name: "Category Tester", pin: "123456" };

describe("Assistant rules: category rules screen", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  const seed = () =>
    cy.wrap(null).then(async () => {
      const add = (subject: string, content: string) =>
        aiMemoryRepo.upsert({ userEmail: testUser.email, kind: "category_rule", subject, content });
      await add("swiggy", "Dining");
      await add("zomato", "Dining");
      await add("uber", "Transport");
    });

  const open = () => {
    cy.visit("/settings/assistant?tab=rules", { onBeforeLoad: (win) => win.localStorage.setItem(E2E_PREMIUM_KEY, "1") });
    cy.get('[data-cy="rules-category-menu"]').click();
    cy.get('[data-cy="category-rules-screen"]').should("be.visible");
  };

  it("is reached from the Assistant row in Settings", () => {
    seed();
    cy.visit("/settings", { onBeforeLoad: (win) => win.localStorage.setItem(E2E_PREMIUM_KEY, "1") });
    cy.get('[data-cy="assistant-settings-summary"]').should("contain", "3 rules");
    cy.get('[data-cy="assistant-settings-menu"]').click();
    cy.location("pathname").should("eq", "/settings/assistant");
    cy.get('[data-cy="assistant-tab-model"]').should("be.visible");
  });

  it("opens from the menu row and shows the rule count there", () => {
    seed();
    cy.visit("/settings/assistant?tab=rules", { onBeforeLoad: (win) => win.localStorage.setItem(E2E_PREMIUM_KEY, "1") });
    cy.get('[data-cy="rules-category-count"]').should("have.text", "3");
    cy.get('[data-cy="rules-category-menu"]').click();
    cy.location("pathname").should("eq", "/settings/assistant-rules/categories");
    cy.get('[data-cy="category-rule"]').should("have.length", 3);
  });

  it("searches by merchant or category", () => {
    seed();
    open();
    cy.get('[data-cy="category-rules-search"]').type("zom");
    cy.get('[data-cy="category-rule"]').should("have.length", 1).and("contain", "Zomato");
    cy.get('[data-cy="category-rules-search"]').clear().type("transport");
    cy.get('[data-cy="category-rule"]').should("have.length", 1).and("contain", "Uber");
    cy.get('[data-cy="category-rules-search"]').clear().type("nothing here");
    cy.get('[data-cy="category-rules-no-match"]').should("be.visible");
  });

  it("filters by category chip and returns to all", () => {
    seed();
    open();
    cy.get('[data-cy="category-rules-chip"]').contains("Dining").click();
    cy.get('[data-cy="category-rule"]').should("have.length", 2);
    cy.get('[data-cy="category-rules-chip"]').contains("All").click();
    cy.get('[data-cy="category-rule"]').should("have.length", 3);
  });

  it("edits and deletes a rule with feedback", () => {
    seed();
    open();
    cy.get('[data-cy="category-rule"]').contains("Uber").parents('[data-cy="category-rule"]').find('[data-cy="category-rule-edit"]').click();
    cy.get('[data-cy="category-rule-input"]').clear().type("Travel{enter}");
    cy.get('[data-cy="category-rule"]').contains("Uber").parents('[data-cy="category-rule"]').find('[data-cy="category-rule-category"]').should("have.text", "Travel");
    cy.contains("Category updated").should("be.visible");

    cy.get('[data-cy="category-rule"]').contains("Swiggy").parents('[data-cy="category-rule"]').find('[data-cy="category-rule-edit"]').click();
    cy.get('[data-cy="category-rule-delete"]').click();
    cy.contains("Rule removed").should("be.visible");
    cy.get('[data-cy="category-rule"]').should("have.length", 2);
  });

  it("keeps the chosen tab in the URL and keeps panels mounted", () => {
    cy.visit("/settings/assistant", { onBeforeLoad: (win) => win.localStorage.setItem(E2E_PREMIUM_KEY, "1") });
    cy.get('[data-cy="assistant-tab-model"]').should("be.visible");
    cy.contains('[role="tab"]', "Voice").click();
    cy.location("search").should("eq", "?tab=voice");
    // The panels stay mounted; only the inactive ones are hidden (the voice panel can be empty on a browser without a speech engine).
    cy.get('[data-cy="assistant-tab-voice"]').should("not.have.attr", "hidden");
    cy.get('[data-cy="assistant-tab-model"]').should("exist").and("have.attr", "hidden");
    cy.contains('[role="tab"]', "Rules").click();
    cy.get('[data-cy="assistant-tab-rules"]').should("be.visible");
    cy.get('[data-cy="assistant-settings-back"]').click();
  });

  it("changes tabs without loading the page again, so a failed load can't restart the app", () => {
    cy.visit("/settings/assistant?tab=voice", { onBeforeLoad: (win) => win.localStorage.setItem(E2E_PREMIUM_KEY, "1") });
    cy.get('[data-cy="assistant-tab-voice"]').should("not.have.attr", "hidden");
    cy.window().then((win) => Object.assign(win, { sameApp: true }));
    cy.intercept({ url: /assistant\?.*_rsc/ }, { forceNetworkError: true });
    for (const tab of ["Model", "Rules", "Voice", "Model"]) {
      cy.contains('[role="tab"]', tab).click();
      cy.location("search").should("eq", `?tab=${tab.toLowerCase()}`);
      cy.get(`[data-cy="assistant-tab-${tab.toLowerCase()}"]`).should("not.have.attr", "hidden");
    }
    cy.wait(1000);
    cy.window().should("have.property", "sameApp", true);
  });

  it("shows an empty state and goes back to the assistant settings", () => {
    open();
    cy.get('[data-cy="category-rules-empty"]').should("be.visible");
    cy.get('[data-cy="category-rules-back"]').click();
    cy.location("pathname").should("eq", "/settings/assistant");
  });
});
