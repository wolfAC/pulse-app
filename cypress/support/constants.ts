/** Marks the premium popup as dismissed in prefsRepo storage (idb-keyval "pulse-prefs"). */
export function dismissPremiumPopup() {
  patchPrefs({ premiumPopupDismissedAt: Date.now() });
}

/** Merges values into the device prefs (idb-keyval "pulse-prefs"). */
export function patchPrefs(patch: Record<string, unknown>) {
  cy.window().then((win) => {
    return new Cypress.Promise<void>((resolve) => {
      const req = win.indexedDB.open("keyval-store");
      req.onupgradeneeded = () => req.result.createObjectStore("keyval");
      req.onsuccess = () => {
        const db = req.result;
        const store = db.transaction("keyval", "readwrite").objectStore("keyval");
        const get = store.get("pulse-prefs");
        get.onsuccess = () => {
          store.put({ ...(get.result || {}), ...patch }, "pulse-prefs");
          store.transaction.oncomplete = () => { db.close(); resolve(); };
        };
      };
      req.onerror = () => resolve();
    });
  });
}

const APP_DATABASES = [
  "PulseFinanceDB",
  "firebaseLocalStorageDb",
  "keyval-store", // prefsRepo + sessionRepo
];

/** Signs the local user out by deleting the remembered session (sessionRepo), then opens /login. */
export function clearSession() {
  cy.visit("/login", {
    onBeforeLoad(win) {
      const req = win.indexedDB.open("keyval-store");
      req.onsuccess = () => {
        const db = req.result;
        if (db.objectStoreNames.contains("keyval")) {
          db.transaction("keyval", "readwrite").objectStore("keyval").delete("pulse-session");
        }
        db.close();
      };
    },
  });
}

/**
 * Resets all app storage. Deletes the databases in `onBeforeLoad`, so the deletes are queued
 * before the app opens any connection and a running app can't write its session back.
 */
export function clearIDB() {
  cy.visit("/login", {
    onBeforeLoad(win) {
      win.localStorage.clear();
      APP_DATABASES.forEach((name) => win.indexedDB.deleteDatabase(name));
    },
  });
}

export function createAndLoginUser(user: { email: string; name: string; pin: string }) {
  cy.visit("/onboarding");
  cy.get('[data-cy="onboarding-name-input"]').type(user.name);
  cy.get('[data-cy="onboarding-email-input"]').type(user.email);
  cy.get('[data-cy="onboarding-pin-input"]').type(user.pin);
  cy.get('[data-cy="onboarding-next-button"]').click();
  cy.get('[data-cy="onboarding-next-button"]').click();
  cy.get('[data-cy="onboarding-next-button"]').click();
  cy.get('[data-cy="onboarding-next-button"]').click();
  // Onboarding calls setManualSession, which writes the auth session to the query cache
  // The dashboard is heavy on a cold dev server; the default 4s is too tight for the first render.
  cy.url({ timeout: 20000 }).should("eq", Cypress.config().baseUrl + "/");
  dismissPremiumPopup();
}
