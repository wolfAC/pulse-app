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

interface TestUser {
  email: string;
  name: string;
  pin: string;
}

/**
 * Saves a record in one of the app's databases. The app creates each of them the first time it needs it, so one
 * that isn't there yet is asked for again: opening it from here would leave the app an empty one.
 */
function putRecord(database: string, store: string, record: unknown, key?: string) {
  cy.window().then(
    (win) =>
      new Cypress.Promise<void>((resolve, reject) => {
        const attempt = (left: number) => {
          const open = win.indexedDB.open(database);
          open.onupgradeneeded = () => open.transaction?.abort();
          open.onerror = () => {
            if (left > 0) setTimeout(() => attempt(left - 1), 50);
            else reject(new Error(`The app never created ${database}`));
          };
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction(store, "readwrite");
            tx.objectStore(store).put(record, key);
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onabort = () => reject(tx.error);
          };
        };
        attempt(60);
      }),
  );
}

/**
 * Puts a profile on the device the way register saves it (userRepo.updateProfile), signed out. Only
 * onboarding.cy.ts walks through the questions themselves.
 */
export function createProfile({ email, name, pin }: TestUser) {
  // Storage belongs to the app's address, so one of its pages has to be open.
  cy.location("origin").then((origin) => {
    if (origin !== new URL(Cypress.config("baseUrl") as string).origin) cy.visit("/login");
  });
  putRecord("PulseFinanceDB", "users", {
    id: `user-${email}`,
    email: email.toLowerCase(),
    name,
    pin,
    selectedGoals: [],
    monthlyIncome: "",
    monthlySavingsGoal: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
}

/** Creates a profile and opens the dashboard with it signed in. */
export function createAndLoginUser(user: TestUser) {
  createProfile(user);
  putRecord("keyval-store", "keyval", { email: user.email.toLowerCase() }, "pulse-session");
  dismissPremiumPopup();
  cy.visit("/");
  // The dashboard is heavy on a cold dev server; the default 4s is too tight for the first render.
  cy.url({ timeout: 20000 }).should("eq", Cypress.config().baseUrl + "/");
}
