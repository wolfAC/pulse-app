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

  describe("launch splash", () => {
    // Only the native shells have __TAURI_INTERNALS__ (and PulseNative, on Android).
    // The splash can be over before the page's load event, so every class it puts on
    // <html> is recorded from the start.
    const visitShell = ({ android = false, lightPhone = false, path = "/login", splash = "" } = {}) => {
      const seen: string[] = [];
      cy.visit(path, {
        onBeforeLoad(win: Cypress.AUTWindow) {
          Object.assign(win, {
            __TAURI_INTERNALS__: {
              invoke: () => new Promise(() => {}),
              transformCallback: () => 1,
              unregisterCallback: () => {},
              metadata: {
                currentWindow: { label: "main" },
                currentWebview: { label: "main", windowLabel: "main" },
              },
            },
            ...(android
              ? { PulseNative: { splashReady: () => {}, splashColours: () => splash, setLightBars: cy.stub().as("lightBars") } }
              : {}),
          });
          if (lightPhone) {
            cy.stub(win, "matchMedia")
              .callThrough()
              .withArgs("(prefers-color-scheme: light)")
              .returns({ matches: true });
          }
          new win.MutationObserver(() => {
            const classes = [...(win.document.documentElement?.classList ?? [])];
            if (classes.includes("is-revealing") && !seen.includes("is-revealing")) {
              seen.push(win.document.querySelector("[data-cut]") ? "opens onto a screen" : "opens onto nothing");
            }
            seen.push(...classes);
          }).observe(win.document, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ["class"],
          });
        },
      });
      return seen;
    };

    it("shows the logo, opens along its cut and leaves the app usable", () => {
      const seen = visitShell();
      cy.get('[data-cy="splash-plate"] .splash-mark').should("have.length", 2);
      cy.get("html", { timeout: 15000 }) // the splash itself takes 3 to 10 seconds
        .should("not.have.class", "is-splash")
        .and("not.have.class", "is-revealing")
        .then(() => {
          expect(seen).to.include.members(["is-splash", "is-revealing", "opens onto a screen"]);
          expect(seen).not.to.include("splash-native");
          expect(seen, "as the device is").to.include("splash-light");
        });
      cy.get('[data-cy="splash-plate"]').should("not.be.visible");
    });

    it("wears the colours of the settings on Android when the app icon follows them", () => {
      visitShell({ android: true, lightPhone: true, splash: "#0b1a15,#e8faf2,#96e8c6,dark" });
      cy.get("html").should((html) => {
        expect(html[0].style.getPropertyValue("--splash-bg")).to.equal("#0b1a15");
        expect(html[0].style.getPropertyValue("--splash-accent")).to.equal("#96e8c6");
      });
      cy.get("html", { timeout: 15000 }).should("not.have.class", "is-splash");
    });

    it("takes over from the system splash on Android: logo in place, colours from the phone", () => {
      const seen = visitShell({ android: true, lightPhone: true });
      cy.get("html", { timeout: 15000 }) // the splash itself takes 3 to 10 seconds
        .should("not.have.class", "is-splash")
        .and("not.have.class", "splash-native")
        .then(() => {
          expect(seen).to.include.members([
            "is-splash",
            "splash-native",
            "splash-light",
            "is-revealing",
          ]);
        });
      cy.get('[data-cy="splash-plate"]').should("not.be.visible");
    });

    // The shell is told whether the top and the bottom of the screen are light. Only the first and the last call
    // count: how many there are in between depends on what has loaded when the splash opens.
    const barCall = (which: "first" | "last", top: boolean, bottom: boolean) =>
      cy.get("@lightBars").should((stub) => {
        const calls = (stub as unknown as sinon.SinonStub).args;
        expect(which === "first" ? calls[0] : calls[calls.length - 1]).to.deep.eq([top, bottom]);
      });

    it("keeps the Android clock and battery icons readable on the app's own theme", () => {
      createAndLoginUser(testUser);
      visitShell({ android: true, lightPhone: true, path: "/" });
      cy.get("html", { timeout: 15000 }).should("not.have.class", "is-splash");
      // Dark icons over the light splash and over the app, which is light by default.
      barCall("first", true, true);
      barCall("last", true, true);
      cy.document().then((doc) => doc.documentElement.classList.replace("light", "dark"));
      barCall("last", false, false);
      cy.document().then((doc) => doc.documentElement.classList.replace("dark", "light"));
      barCall("last", true, true);
    });

    it("keeps them readable on the two colours of login", () => {
      visitShell({ android: true, lightPhone: true });
      cy.get("html", { timeout: 15000 }).should("not.have.class", "is-splash");
      // In the light theme both plates are dark enough for light icons.
      barCall("first", true, true);
      barCall("last", false, false);
    });

    it("never shows in a browser", () => {
      cy.visit("/login");
      cy.get('[data-cy="splash-plate"]').should("not.be.visible");
      cy.get("html", { timeout: 15000 }).should("not.have.class", "is-splash");
    });
  });

  describe("export", () => {
    it("saves the backup through the native dialog and file write", () => {
      createAndLoginUser(testUser);
      const saveFile = cy.stub().as("saveFile").resolves("/tmp/pulse-backup.json");
      const writeTextFile = cy.stub().as("writeTextFile").resolves();

      cy.visit("/settings", withDesktop({ saveFile, writeTextFile }));
      cy.get('[data-cy="settings-data"]').click();
      cy.get('[data-cy="settings-export"]').click();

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
      cy.get('[data-cy="settings-data"]').click();
      cy.get('[data-cy="settings-export"]').click();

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
      cy.get('[data-cy="settings-data"]').click();
      cy.get('[data-cy="settings-export"]').click();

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

    it("offers the update for a desktop update and installs on click", () => {
      createAndLoginUser(testUser);
      const installUpdate = cy.stub().as("installUpdate").resolves();
      cy.visit("/", withDesktop({ checkForUpdates: available(), installUpdate }));

      cy.contains("Update available").should("be.visible");
      cy.contains("button", "View").click();
      cy.get('[data-cy="update-dialog"]').should("contain", "Zenso 9.9.9 is ready").and("contain", "It installs by itself");
      cy.get('[data-cy="update-download-button"]').should("contain", "Update now").click();
      cy.get("@installUpdate").should("have.been.calledOnce");
    });

    it("offers Download for a manual (Android) update", () => {
      createAndLoginUser(testUser);
      const installUpdate = cy.stub().as("installUpdate").resolves();
      cy.visit("/", withDesktop({ checkForUpdates: available({ manual: true }), installUpdate }));

      cy.contains("button", "View").click();
      cy.get('[data-cy="update-dialog"]').should("contain", "Download it and open the file");
      cy.get('[data-cy="update-download-button"]').should("contain", "Download").click();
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
      cy.get('[data-cy="update-dialog"]').should("contain", "Zenso 9.9.9 is ready").and("contain", "Download it and open the file");
      cy.get('[data-cy="update-download-button"]').click();
      cy.get("@installUpdate").should("have.been.calledOnce");
    });

    it("confirms when already up to date", () => {
      openSettings({ checkForUpdates: () => Promise.resolve({ status: "up-to-date" }) });
      cy.contains("You're up to date").should("be.visible");
    });

    it("says no release is published when the check is unsupported", () => {
      openSettings({ checkForUpdates: () => Promise.resolve({ status: "unsupported" }) });
      cy.contains("no release has been published yet").should("be.visible");
    });
  });
});
