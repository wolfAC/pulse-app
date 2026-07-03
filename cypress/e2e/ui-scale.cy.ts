import { clearIDB, createAndLoginUser } from "../support/constants";

describe("UI density/scale", () => {
  const testUser = {
    email: "ui-scale-test@example.com",
    name: "Scale Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("keeps root font-size (and rem-sized layout) constant as the viewport crosses the tablet/desktop breakpoints", () => {
    createAndLoginUser(testUser);
    cy.visit("/");
    cy.get('[data-cy="global-search-trigger"]').should("be.visible");
    // Let the UiScaleApplicator effect apply the persisted density class
    // before sampling widths, so we're not racing the initial mount.
    cy.wait(300);

    // Regression: globals.css used to redefine each ui-scale-* class's
    // font-size differently per viewport tier (mobile/tablet/desktop) with a
    // `transition: font-size` on <html>, so simply resizing across 768px or
    // 1024px caused every rem-sized element — most visibly this header
    // search button (w-full max-w-sm sm:w-64 md:w-80) — to animate/resize
    // even though the user's chosen density setting never changed.
    let referenceWidth: number;
    [700, 800, 900, 1024, 1100, 1280, 1440].forEach((w, i) => {
      cy.viewport(w, 900);
      cy.get('[data-cy="global-search-trigger"]')
        .then(($el) => $el[0].getBoundingClientRect().width)
        .then((width) => {
          if (i === 0) {
            referenceWidth = width;
          } else {
            expect(width).to.be.closeTo(referenceWidth, 1);
          }
        });
    });
  });
});
