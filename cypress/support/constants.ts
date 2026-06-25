function clearDb(win: Window, dbName: string): Promise<void> {
  return new Promise<void>((resolve) => {
    const req = win.indexedDB.open(dbName);
    req.onupgradeneeded = (ev) => {
      (ev.target as IDBOpenDBRequest).transaction?.abort();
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
}

export function clearIDB() {
  cy.window({ timeout: 15000 }).then((win) => {
    return new Cypress.Promise<void>((resolve) => {
      // deleteDatabase avoids the blocking-transaction issue that clearDb() hits
      // when the Firebase SDK holds firebaseLocalStorageDb open.
      const deleteFirebaseDb = new Promise<void>((res) => {
        const req = win.indexedDB.deleteDatabase("firebaseLocalStorageDb");
        req.onsuccess = () => res();
        req.onerror = () => res();
        req.onblocked = () => res();
      });
      Promise.all([
        clearDb(win, "PulseFinanceDB"),
        deleteFirebaseDb,
      ]).then(() => resolve());
    });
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
  // Onboarding calls setManualSession → dispatch(login) — user is already authenticated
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
