import { clearIDB, createAndLoginUser } from "../support/constants";
import { selectTime } from "../support/date-picker";

/**
 * Desktop shell behaviour that the web build only reaches when `window.desktop`
 * exists (installed by src/lib/desktop/tauri-bridge.ts inside Tauri). The bridge
 * itself is stubbed here, exactly like drive-sync.cy.ts does for Electron, so
 * these cover the app-side contract: native save dialog + file write for
 * export, and native notification delivery.
 */
describe("Desktop shell integration", () => {
  const testUser = {
    email: "desktop-bridge@example.com",
    name: "Desktop Tester",
    pin: "123456",
  };

  type DesktopStub = Record<string, unknown>;
  // `stub` may be a factory so errors/promises can be built inside the app's
  // own window: an Error from the spec realm fails the app's `instanceof Error`.
  const withDesktop = (stub: DesktopStub | ((win: Cypress.AUTWindow) => DesktopStub)) => ({
    onBeforeLoad(win: Cypress.AUTWindow) {
      (win as unknown as { desktop: DesktopStub }).desktop = {
        checkForUpdates: () => Promise.resolve({ status: "unsupported" }),
        ...(typeof stub === "function" ? stub(win) : stub),
      };
    },
  });

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  describe("export", () => {
    it("saves the backup through the native dialog and file write", () => {
      createAndLoginUser(testUser);
      const saveFile = cy.stub().as("saveFile").resolves("/tmp/pulse-backup.json");
      const writeTextFile = cy.stub().as("writeTextFile").resolves();

      cy.visit("/settings", withDesktop({ saveFile, writeTextFile }));
      cy.contains("button", /^Export$/).click();

      cy.get("@saveFile").should("have.been.calledOnce");
      cy.get("@saveFile").should(
        "have.been.calledWithMatch",
        { defaultName: Cypress.sinon.match(/^backup-\d{4}-\d{2}-\d{2}\.json$/) },
      );
      cy.get("@writeTextFile").should("have.been.calledOnce");
      cy.get<sinon.SinonStub>("@writeTextFile").then((stub) => {
        const [path, contents] = stub.firstCall.args as [string, string];
        expect(path).to.eq("/tmp/pulse-backup.json");
        expect(JSON.parse(contents)).to.have.property("data");
      });
      cy.contains("Export complete").should("be.visible");
    });

    it("does nothing (no toast, no write) when the user cancels the dialog", () => {
      createAndLoginUser(testUser);
      const saveFile = cy.stub().as("saveFile").resolves(null);
      const writeTextFile = cy.stub().as("writeTextFile").resolves();

      cy.visit("/settings", withDesktop({ saveFile, writeTextFile }));
      cy.contains("button", /^Export$/).click();

      cy.get("@saveFile").should("have.been.calledOnce");
      cy.wait(500);
      cy.get("@writeTextFile").should("not.have.been.called");
      cy.contains("Export complete").should("not.exist");
      cy.contains("Export failed").should("not.exist");
    });

    it("shows a destructive toast when the native write fails", () => {
      createAndLoginUser(testUser);
      cy.visit(
        "/settings",
        withDesktop((win) => ({
          saveFile: () => Promise.resolve("/tmp/pulse-backup.json"),
          writeTextFile: () => win.Promise.reject(new win.Error("disk full")),
        })),
      );
      cy.contains("button", /^Export$/).click();

      cy.contains("Export failed").should("be.visible");
      cy.contains("disk full").should("be.visible");
    });
  });

  describe("notifications", () => {
    it("delivers a due habit reminder through the native notifier", () => {
      createAndLoginUser(testUser);
      cy.visit("/habits");

      cy.get('[data-cy="habits-add-button"]').click();
      cy.get('[data-cy="habit-name-input"]').type("Desktop Reminder Habit");
      const past = new Date(Date.now() - 5 * 60000);
      const hh = String(past.getHours()).padStart(2, "0");
      const mm = String(past.getMinutes()).padStart(2, "0");
      selectTime('[data-cy="habit-reminder-time-input"]', `${hh}:${mm}`);
      cy.get('[data-cy="habit-submit-button"]').click();
      cy.contains("Desktop Reminder Habit").should("be.visible");

      const notify = cy.stub().as("notify").resolves();
      cy.visit("/", withDesktop({ notify }));

      cy.get("@notify", { timeout: 20000 }).should("have.been.called");
      cy.get("@notify").should(
        "have.been.calledWithMatch",
        { title: "Habit Reminder", body: 'Time to check in on "Desktop Reminder Habit".' },
      );
    });
  });
  describe("updates", () => {
    const available = (extra: Record<string, unknown> = {}) => () =>
      Promise.resolve({ status: "available", result: { version: "9.9.9", ...extra } });

    it("offers Install & restart for a desktop update and installs on click", () => {
      createAndLoginUser(testUser);
      const installUpdate = cy.stub().as("installUpdate").resolves();
      cy.visit("/", withDesktop({ checkForUpdates: available(), installUpdate }));

      cy.contains("Update available").should("be.visible");
      cy.contains("Pulse 9.9.9 is ready to install.").should("be.visible");
      cy.contains("button", "Install & restart").click();
      cy.get("@installUpdate").should("have.been.calledOnce");
    });

    it("offers Download for a manual (Android) update", () => {
      createAndLoginUser(testUser);
      const installUpdate = cy.stub().as("installUpdate").resolves();
      cy.visit("/", withDesktop({ checkForUpdates: available({ manual: true }), installUpdate }));

      cy.contains("Pulse 9.9.9 is ready to download.").should("be.visible");
      cy.contains("button", "Install & restart").should("not.exist");
      cy.contains("button", "Download").click();
      cy.get("@installUpdate").should("have.been.calledOnce");
    });

    it("stays quiet when already up to date", () => {
      createAndLoginUser(testUser);
      cy.visit(
        "/",
        withDesktop({
          checkForUpdates: () => Promise.resolve({ status: "up-to-date" }),
          installUpdate: () => Promise.resolve(),
        }),
      );
      cy.wait(1500);
      cy.contains("Update available").should("not.exist");
    });
  });
  describe("settings > check for updates", () => {
    const openSettings = (stub: Record<string, unknown>) => {
      createAndLoginUser(testUser);
      cy.visit("/settings", withDesktop(stub));
      cy.get('[data-cy="check-update-button"]').scrollIntoView().click();
    };

    it("offers Download for an Android (manual) update and starts it on click", () => {
      const installUpdate = cy.stub().as("installUpdate").resolves();
      openSettings({
        checkForUpdates: () =>
          Promise.resolve({ status: "available", result: { version: "9.9.9", manual: true } }),
        installUpdate,
      });
      cy.contains("Pulse 9.9.9 is ready to download.").should("be.visible");
      cy.contains("button", "Download").click();
      cy.get("@installUpdate").should("have.been.calledOnce");
    });

    it("confirms when already up to date", () => {
      openSettings({ checkForUpdates: () => Promise.resolve({ status: "up-to-date" }) });
      cy.contains("You're up to date").should("be.visible");
    });

    it("says no release is published when the check is unsupported", () => {
      openSettings({ checkForUpdates: () => Promise.resolve({ status: "unsupported" }) });
      cy.contains("No published release was found yet").should("be.visible");
    });
  });
});
