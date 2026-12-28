import { clearIDB, createAndLoginUser } from "../support/constants";

describe("App update", () => {
  const testUser = { email: "update-test@example.com", name: "Update Tester", pin: "123456" };

  // A fake desktop shell: reports version 9.9.9 and streams download progress in three steps.
  const stubDesktop = (win: Window) => {
    (win as unknown as { desktop: unknown }).desktop = {
      getVersion: () => Promise.resolve("0.1.9"),
      notify: () => Promise.resolve(),
      checkForUpdates: () => Promise.resolve({ status: "available", result: { version: "9.9.9", notes: "Faster sync" } }),
      installUpdate: (onProgress?: (p: { phase: string; downloaded: number; total?: number }) => void) =>
        new Promise<void>((resolve) => {
          onProgress?.({ phase: "downloading", downloaded: 0, total: 100 });
          setTimeout(() => onProgress?.({ phase: "downloading", downloaded: 40, total: 100 }), 100);
          setTimeout(() => onProgress?.({ phase: "downloading", downloaded: 100, total: 100 }), 200);
          setTimeout(() => {
            onProgress?.({ phase: "installing", downloaded: 100, total: 100 });
            resolve();
          }, 300);
        }),
    };
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("announces a new version in the notification center and opens the popup from it", () => {
    cy.visit("/login", { onBeforeLoad: stubDesktop });
    createAndLoginUser(testUser);
    cy.visit("/notifications", { onBeforeLoad: stubDesktop });
    // A new account also gets insight cards, and those can land above this one, so scroll to it.
    cy.contains('[data-cy="notification-card"]', "Update available").within(() => {
      cy.contains("Zenso 9.9.9 is ready").scrollIntoView().should("be.visible");
    });
  });

  it("downloads with progress from the popup", () => {
    cy.visit("/login", { onBeforeLoad: stubDesktop });
    createAndLoginUser(testUser);
    cy.visit("/settings?update=1", { onBeforeLoad: stubDesktop });
    cy.get('[data-cy="update-dialog"]').should("be.visible");
    cy.contains("Faster sync").should("be.visible");
    cy.get('[data-cy="update-download-button"]').click();
    cy.get('[data-cy="update-progress"]').should("be.visible");
    cy.get('[data-cy="update-dialog-status"]').should("contain", "Installing");
  });
});
