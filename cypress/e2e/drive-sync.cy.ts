import { selectFullDate } from "../support/date-picker";
import { clearIDB, dismissPremiumPopup, patchPrefs } from "../support/constants";

describe("Google Drive Sync Flow", () => {
  const testUser = {
    email: "drive-test@example.com",
    name: "Drive Tester",
    pin: "123456",
  };

  /**
   * Make ALL Firestore network requests fail immediately (403).
   * Without this, Firestore connection attempts hang for 30-60s because there
   * is no real Firebase project reachable in Cypress — far beyond Cypress's
   * retry window and the test's assertion timeouts.
   *
   * Affected callers that have their own catch/fallback and won't break:
   *   - pricingService.getPricing()  → falls back to IDB pricingCache
   *   - AuthProvider onAuthStateChanged → falls back to userRepo (local IDB)
   *   - premiumService.syncPremiumStatus() → falls back to premiumCache
   *   - refreshProfile() → logs and swallows the error
   */
  function blockFirestore() {
    cy.intercept("GET", "https://firestore.googleapis.com/**", {
      statusCode: 403,
      body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } },
    });
    cy.intercept("POST", "https://firestore.googleapis.com/**", {
      statusCode: 403,
      body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } },
    });
  }

  /**
   * Pre-seed the Dexie pricingCache table so pricingService.getPricing()
   * returns the cached data instead of throwing when Firestore is blocked.
   * Must be called while a page with an open PulseFinanceDB connection is active.
   */
  function seedPricingCache() {
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction("pricingCache", "readwrite");
            tx.objectStore("pricingCache").put({
              id: "current",
              data: {
                plans: {
                  "premium-monthly": {
                    name: "Monthly",
                    actualPrice: 299,
                    features: ["Advanced Analytics"],
                  },
                },
                updatedAt: 1_000_000_000_000,
              },
              updatedAt: 1_000_000_000_000,
            });
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); resolve(); };
          } catch {
            db.close();
            resolve();
          }
        };
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
  }

  /**
   * Directly seeds the local `goals` table with a record sharing an id with
   * the mocked remote backup (see the sync-conflict test), so mergeSync()
   * detects an ID collision where both sides were modified since the last
   * sync (0). Must be called while a page with an open PulseFinanceDB
   * connection is active, same as seedPricingCache().
   */
  function seedConflictingGoal(id = "goal_conflict_1") {
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction("goals", "readwrite");
            tx.objectStore("goals").put({
              id,
              userEmail: "drive-test@example.com",
              title: "Local Title",
              normalizedTitle: "local title",
              description: "Local description",
              priority: "medium",
              status: "active",
              progress: 10,
              context: "personal",
              createdAt: 1_000_000_000_000,
              updatedAt: 2_000_000_000_000,
              deleted: false,
              sourceDevice: "local-device",
              syncVersion: 1,
            });
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); resolve(); };
          } catch {
            db.close();
            resolve();
          }
        };
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
  }

  beforeEach(() => {
    blockFirestore();
    // Cypress clears localStorage between tests but not IndexedDB (session, prefs, data)
    clearIDB();
  });

  /**
   * Populates localStorage with a mock Firebase auth user so `getAuthToken()`
   * returns a token without requiring a real Firebase session. Firebase checks
   * IndexedDB first (empty in Cypress), then falls back to localStorage where
   * we store a fake JWT with a far-future `exp` so it never triggers a refresh.
   *
   * Also intercepts Firebase's server-side validation endpoints as a safety net
   * in case the SDK tries to verify the mock token.
   */
  function mockFirebaseAuth() {
    cy.intercept("POST", "https://identitytoolkit.googleapis.com/**", {
      statusCode: 200,
      body: { users: [{ localId: "drive-test-uid", email: "drive-test@example.com", emailVerified: true }] },
    });
    cy.intercept("POST", "https://securetoken.googleapis.com/**", {
      statusCode: 200,
      body: { access_token: "mock-id-token", id_token: "mock-id-token", refresh_token: "mock-refresh-token", expires_in: "3600" },
    });

    // Read Firebase config from .env.local via a Cypress task (Node.js side)
    // so no values are hardcoded in the test file.
    cy.task<{ apiKey: string; projectId: string }>("getFirebaseConfig").then(({ apiKey, projectId }) => {
      cy.window().then((win) => {
        const b64u = (obj: object) =>
          win.btoa(JSON.stringify(obj)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

        const fakeIdToken = [
          b64u({ alg: "RS256", typ: "JWT" }),
          b64u({
            iss: `https://securetoken.google.com/${projectId}`,
            aud: projectId,
            sub: "drive-test-uid",
            user_id: "drive-test-uid",
            email: "drive-test@example.com",
            email_verified: true,
            exp: 9_999_999_999,
            iat: 1_000_000_000,
            auth_time: 1_000_000_000,
          }),
          "FAKE_SIGNATURE",
        ].join(".");

        win.localStorage.setItem(
          `firebase:authUser:${apiKey}:[DEFAULT]`,
          JSON.stringify({
            uid: "drive-test-uid",
            email: "drive-test@example.com",
            emailVerified: true,
            isAnonymous: false,
            providerData: [{ uid: "drive-test@example.com", email: "drive-test@example.com", providerId: "password", displayName: null, photoURL: null, phoneNumber: null }],
            stsTokenManager: {
              refreshToken: "mock-refresh-token",
              accessToken: fakeIdToken,
              expirationTime: 9_999_999_999_000,
            },
            createdAt: "1000000000000",
            lastLoginAt: "1000000000000",
            apiKey,
            appName: "[DEFAULT]",
          })
        );
      });
    });
  }

  function createUser(user: { email: string; name: string; pin: string }) {
    cy.visit("/onboarding");
    cy.get('[data-cy="onboarding-name-input"]').type(user.name);
    cy.get('[data-cy="onboarding-email-input"]').type(user.email);
    cy.get('[data-cy="onboarding-pin-input"]').type(user.pin);
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
  }

  function upgradeToPremium() {
    // Seed pricing cache before the page loads so pricingService has a fallback
    // when the Firestore call is blocked. Must run while the previous page's
    // PulseFinanceDB connection is still open.
    seedPricingCache();

    cy.visit("/payments/upgrade?plan=premium-monthly", {
      onBeforeLoad(win) {
        type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
        type RazorpayOpts = { handler?: (r: RazorpayResponse) => void };
        (win as unknown as { Razorpay: unknown }).Razorpay = class {
          private options: RazorpayOpts;
          constructor(options: RazorpayOpts) { this.options = options; }
          on() {
            // No-op: the real SDK registers payment.failed listeners here.
          }
          open() {
            if (this.options?.handler) {
              this.options.handler({
                razorpay_order_id: "order_mock_123",
                razorpay_payment_id: "pay_mock_456",
                razorpay_signature: "sig_mock_789",
              });
            }
          }
        };
      },
    });

    cy.intercept("GET", "**/checkout.js", { body: "" });

    cy.intercept("POST", "/api/payment/create-order", {
      statusCode: 200,
      body: { orderId: "order_mock_123", amount: 29900, currency: "INR" },
    }).as("createOrder");

    cy.intercept("POST", "/api/payment/verify", {
      statusCode: 200,
      body: { success: true },
    }).as("verifyPayment");

    // Pricing loads from IDB cache after Firestore fails — wait up to 10s for the button
    cy.contains("button", "Pay Now", { timeout: 10000 }).click();
    cy.wait("@createOrder");
    cy.wait("@verifyPayment");
    cy.contains("Premium Activated").should("be.visible");
    cy.get('button').contains("Continue").click();
    // The plan syncs from Firestore, which is blocked here, so the user stays on the free plan and the
    // daily upsell popup would cover every page these tests open next.
    cy.url().should("eq", Cypress.config("baseUrl") + "/");
    dismissPremiumPopup();
  }

  /**
   * Injects a `window.desktop` stub so useDrive() takes every Electron code
   * path (checkConnectionElectron, getElectronDriveToken, driveUploadDirect,
   * driveDownloadDirect). Use as the `onBeforeLoad` callback of cy.visit().
   *
   * `desktop.fetch` is deliberately left returning 401 — all Electron Drive
   * operations bypass the Vercel API, so it should never be called.
   */
  function stubWindowDesktop(win: Cypress.AUTWindow) {
    (win as unknown as { desktop: unknown }).desktop = {
      startOAuthServer: () => Promise.resolve(12345),
      onOAuthCallback: () => {},
      stopOAuthServer: () => Promise.resolve(),
      openAuthPopup: () => Promise.resolve(),
      openExternal: () => Promise.resolve(),
      fetch: () => Promise.resolve({ ok: false, status: 401, statusText: "Blocked", body: "" }),
    };
  }

  /**
   * Overrides the global Firestore block specifically for the Drive integration
   * document, returning a pre-connected state. Must be registered AFTER
   * blockFirestore() — Cypress uses last-match-wins ordering, so this intercept
   * takes priority over the general 403 block for this path only.
   *
   * Covers both checkConnectionElectron() (initial load) and
   * getElectronDriveToken() (backup/restore/sync operations).
   */
  function mockFirestoreIntegrationConnected() {
    cy.intercept("GET", "https://firestore.googleapis.com/**/integrations/googleDrive*", {
      statusCode: 200,
      body: {
        fields: {
          accessToken: { stringValue: "mock-drive-access-token" },
          refreshToken: { stringValue: "mock-drive-refresh-token" },
          // Far-future expiry (year ~2286) — prevents getElectronDriveToken()
          // from attempting a token refresh during the test.
          expiry: { integerValue: "9999999999999" },
          connected: { booleanValue: true },
          updatedAt: { integerValue: "1000000000000" },
        },
      },
    });
  }

  it("should automatically back up to Google Drive after saving a goal, with no manual Backup button", () => {
    createUser(testUser);
    // Premium purchase itself now requires a Firebase-authenticated session
    // (the create-order/verify routes verify a Bearer ID token), so this must
    // run before upgradeToPremium(), not just before the later Drive-connect
    // step it originally targeted.
    mockFirebaseAuth();
    upgradeToPremium();

    // Mock the connection check to return 200 so isConnected becomes true
    // and the Restore/Sync buttons are rendered.
    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    // Mock the internal upload-backup API route used by the auto-backup
    // Dexie hook (src/features/drive/lib/auto-backup.ts).
    cy.intercept("POST", "**/api/drive/upload-backup", {
      statusCode: 200,
      body: { success: true },
    }).as("uploadBackup");

    cy.visit("/settings");
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");
    // Backup is automatic now — the manual button is gone.
    cy.contains("button", "Backup").should("not.exist");

    // Automatic backup pulls before it pushes; this Drive has no backup yet, so the device's data is uploaded.
    cy.intercept("GET", "**/api/drive/download-backup", {
      statusCode: 500,
      body: { error: "No backup file found on Drive" },
    });

    // Any save (here: creating a goal) fires the Dexie `creating` hook,
    // which schedules a debounced auto-backup upload.
    cy.visit("/goals");
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Auto-backup goal");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    // Auto-backup debounces ~8s of inactivity before uploading.
    cy.wait("@uploadBackup", { timeout: 15000 });
  });

  it("should never replace a fuller backup on Drive with this device's data", () => {
    createUser(testUser);
    mockFirebaseAuth();
    upgradeToPremium();
    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    });
    // Drive already holds a goal this device does not have.
    cy.intercept("GET", "**/api/drive/download-backup", {
      statusCode: 200,
      body: {
        content: JSON.stringify({
          version: "1.0",
          exportedAt: 0,
          metadata: { lastSyncAt: 0, deviceId: "other_device", appVersion: "1.0.0" },
          data: { goals: [{ id: "goal_remote", userEmail: testUser.email, title: "Only on Drive", normalizedTitle: "only on drive", priority: "medium", progress: 0, status: "active", createdAt: 1, updatedAt: 1, deleted: false }] },
        }),
      },
    });
    cy.intercept("POST", "**/api/drive/upload-backup", (req) => {
      req.reply({ statusCode: 200, body: { success: true } });
    }).as("uploadBackup");

    cy.visit("/goals");
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Made on this device");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    // Whatever gets uploaded must still contain the goal that only Drive had. The first upload can be the
    // sync right after sign-in, so keep going until the one that also has the new goal.
    const checkUploads = (left: number): void => {
      cy.wait("@uploadBackup", { timeout: 20000 }).then(({ request }) => {
        const uploaded = JSON.parse(request.body.content);
        const titles = (uploaded.data.goals as { title: string }[]).map((g) => g.title);
        expect(titles).to.include("Only on Drive");
        if (!titles.includes("Made on this device") && left > 1) checkUploads(left - 1);
        else expect(titles).to.include("Made on this device");
      });
    };
    checkUploads(3);
  });

  it("should pull data from Google Drive by itself after sign-in, with no Restore button", () => {
    createUser(testUser);
    // Premium purchase itself now requires a Firebase-authenticated session
    // (the create-order/verify routes verify a Bearer ID token), so this must
    // run before upgradeToPremium(), not just before the later Drive-connect
    // step it originally targeted.
    mockFirebaseAuth();
    upgradeToPremium();

    // Mock the connection check to return 200 so isConnected becomes true
    // and the Backup/Restore buttons are rendered.
    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    // Mock the internal download-backup API route used by the automatic sync
    cy.intercept("GET", "**/api/drive/download-backup", {
      statusCode: 200,
      body: {
        content: JSON.stringify({
          version: "1.0",
          exportedAt: 0,
          metadata: { lastSyncAt: 0, deviceId: "mock_device", appVersion: "1.0.0" },
          data: {
            goals: [{ id: "goal_1", title: "Restored Goal", status: "active", createdAt: 0, updatedAt: 0, deletedAt: null }],
            reviews: [],
            healthEntries: [],
            healthWorkouts: [],
            transactions: [],
            budgets: [],
            savingsGoals: [],
            events: [],
            notifications: [],
          },
        }),
      },
    }).as("downloadBackup");
    // The new account's own notifications are not on Drive yet, so the pull is followed by an upload.
    cy.intercept("POST", "**/api/drive/upload-backup", { statusCode: 200, body: { success: true } });

    cy.visit("/settings");
    // Wait for the Drive section to show connected state before clicking
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");
    cy.get('[data-cy="drive-restore-button"]').should("not.exist");

    cy.wait("@downloadBackup");
    cy.contains("Synced from Google Drive").should("be.visible");
  });

  // ── Electron path tests ──────────────────────────────────────────────────
  // These simulate the Electron environment by injecting window.desktop via
  // onBeforeLoad and overriding the Firestore block for the integration doc.
  // All Drive operations go directly to Google's API (driveUploadDirect /
  // driveDownloadDirect) — the Vercel proxy is never called.

  it("Electron: should automatically back up to Google Drive after saving a goal", () => {
    createUser(testUser);
    // Premium purchase itself now requires a Firebase-authenticated session
    // (the create-order/verify routes verify a Bearer ID token), so this must
    // run before upgradeToPremium(), not just before the later Drive-connect
    // step it originally targeted.
    mockFirebaseAuth();
    upgradeToPremium();

    // Override Firestore block for the Drive integration doc so
    // checkConnectionElectron() and getElectronDriveToken() return a connected
    // state. Registered after blockFirestore() so it wins via last-match priority.
    mockFirestoreIntegrationConnected();

    // driveUploadDirect lists files first, then POSTs a new file.
    // Use a single handler to serve both GET patterns from the same alias.
    cy.intercept("GET", "https://www.googleapis.com/drive/v3/files**", {
      statusCode: 200,
      body: { files: [] }, // no existing file → triggers POST (not PATCH)
    }).as("driveListFiles");

    cy.intercept("POST", "https://www.googleapis.com/upload/drive/v3/files**", {
      statusCode: 200,
      body: { id: "new-backup-file-id", name: "pulse-backup.json" },
    }).as("driveUpload");

    cy.visit("/settings", { onBeforeLoad: stubWindowDesktop });
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");
    cy.contains("button", "Backup").should("not.exist");

    // window.desktop must be re-stubbed on this second full navigation.
    cy.visit("/goals", { onBeforeLoad: stubWindowDesktop });
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Auto-backup goal (electron)");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    cy.wait("@driveListFiles", { timeout: 15000 });
    cy.wait("@driveUpload", { timeout: 15000 });
  });

  it("Electron: should pull data from Google Drive by itself after sign-in", () => {
    createUser(testUser);
    // Premium purchase itself now requires a Firebase-authenticated session
    // (the create-order/verify routes verify a Bearer ID token), so this must
    // run before upgradeToPremium(), not just before the later Drive-connect
    // step it originally targeted.
    mockFirebaseAuth();
    upgradeToPremium();

    mockFirestoreIntegrationConnected();

    const backupContent = JSON.stringify({
      version: "1.0",
      exportedAt: 0,
      metadata: { lastSyncAt: 0, deviceId: "mock_device", appVersion: "1.0.0" },
      data: {
        goals: [{ id: "goal_e2e", title: "Electron Restored Goal", status: "active", createdAt: 0, updatedAt: 0, deletedAt: null }],
        reviews: [],
        healthEntries: [],
        healthWorkouts: [],
        transactions: [],
        budgets: [],
        savingsGoals: [],
        events: [],
        notifications: [],
      },
    });

    // driveDownloadDirect: first lists files to get the file ID, then downloads
    // the raw content. Use a request handler to distinguish the two GET shapes.
    cy.intercept("GET", "https://www.googleapis.com/drive/v3/files**", (req) => {
      if (req.url.includes("alt=media")) {
        // Download content request — return raw backup JSON
        req.reply({ statusCode: 200, body: backupContent });
      } else {
        // List files request — return one existing backup file
        req.reply({ statusCode: 200, body: { files: [{ id: "existing-backup-file-id" }] } });
      }
    }).as("driveGet");

    cy.visit("/settings", { onBeforeLoad: stubWindowDesktop });
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");
    cy.get('[data-cy="drive-restore-button"]').should("not.exist");

    // Two GET calls: list files + download content
    cy.wait("@driveGet");
    cy.wait("@driveGet");

    cy.contains("Synced from Google Drive").should("be.visible");
  });

  it("should require confirmation before disconnecting Google Drive", () => {
    createUser(testUser);
    mockFirebaseAuth();
    upgradeToPremium();

    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");
    cy.intercept("POST", "**/api/drive/revoke-token", {
      statusCode: 200,
      body: { revoked: true },
    }).as("revokeToken");

    cy.visit("/settings");
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");

    // Fixed: Disconnect used to fire immediately on click, unlike every other
    // destructive action in the app. Cancelling the confirmation must leave
    // the connection untouched.
    cy.get('[data-cy="drive-disconnect-button"]').click({ force: true });
    cy.contains("Disconnect Google Drive?").should("be.visible");
    cy.contains("button", "Cancel").click();
    cy.contains("Disconnect Google Drive?").should("not.exist");
    cy.get('[data-cy="drive-status"]').should("contain", "Connected");

    // Confirming actually disconnects.
    cy.get('[data-cy="drive-disconnect-button"]').click({ force: true });
    cy.contains("Disconnect Google Drive?").should("be.visible");
    cy.get("[role=\"alertdialog\"]").contains("button", "Disconnect").click();

    cy.wait("@revokeToken");
    cy.contains("Drive disconnected").should("be.visible");
  });

  it("shows the Ledger connection card with status pill, ring and side-by-side actions", () => {
    createUser(testUser);
    mockFirebaseAuth();
    upgradeToPremium();
    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    cy.visit("/settings");
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");
    cy.get('[role="img"][aria-label*="sync" i], [role="img"][aria-label="Backup complete"]').should("exist");
    cy.get('[data-cy="drive-sync-button"]').scrollIntoView().should("be.visible").and("not.be.disabled");
    cy.get('[data-cy="drive-restore-button"]').should("not.exist");
    cy.get('[data-cy="drive-disconnect-button"]').should("be.visible");
    cy.get('[data-cy="drive-auto-sync"]').should("exist");
  });

  // ── Sync conflict dialog ─────────────────────────────────────────────────

  it("should keep the sync conflict dialog open on Escape and recover cleanly when dismissed", () => {
    createUser(testUser);
    // Premium purchase itself now requires a Firebase-authenticated session
    // (the create-order/verify routes verify a Bearer ID token), so this must
    // run before upgradeToPremium(), not just before the later Drive-connect
    // step it originally targeted.
    mockFirebaseAuth();
    upgradeToPremium();
    // Background sync settles conflicts by itself (newest wins); this test is about the manual Sync dialog.
    patchPrefs({ driveAutoSync: false });

    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    // Remote backup has a goal with the same id as the one we seed locally,
    // both "modified" since lastSyncAt (0) — this produces a sync conflict.
    cy.intercept("GET", "**/api/drive/download-backup", {
      statusCode: 200,
      body: {
        content: JSON.stringify({
          version: "1.0",
          exportedAt: 0,
          metadata: { lastSyncAt: 0, deviceId: "remote_device", appVersion: "1.0.0" },
          data: {
            goals: [{
              id: "goal_conflict_1",
              userEmail: "drive-test@example.com",
              title: "Remote Title",
              normalizedTitle: "remote title",
              description: "Remote description",
              priority: "high",
              status: "active",
              progress: 50,
              context: "personal",
              createdAt: 1_000_000_000_000,
              updatedAt: 3_000_000_000_000,
              deleted: false,
              sourceDevice: "remote-device",
              syncVersion: 1,
            }],
            reviews: [],
            healthEntries: [],
            healthWorkouts: [],
            transactions: [],
            budgets: [],
            savingsGoals: [],
            events: [],
            notifications: [],
          },
        }),
      },
    }).as("downloadBackup");

    seedConflictingGoal();

    cy.visit("/settings");
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");
    cy.get('[data-cy="drive-sync-button"]').click({ force: true });

    cy.wait("@downloadBackup");

    cy.contains("Sync Conflict: goals", { timeout: 10000 }).should("be.visible");

    // Pressing Escape must NOT silently dismiss an unresolved conflict —
    // otherwise activeConflict would be stuck with no way to reopen the dialog.
    cy.get("body").type("{esc}");
    cy.contains("Sync Conflict: goals").should("be.visible");

    // The default close (X) button is still an explicit dismissal action. It
    // must clear the stuck conflict state and tell the user how to retry,
    // instead of leaving the app in an unrecoverable dead-end.
    cy.get('[data-slot="dialog-close"]').click();
    cy.contains("Sync Conflict: goals").should("not.exist");
    cy.contains("Sync left unresolved").should("be.visible");

    // Recovery: Sync now must still be usable, not stuck disabled forever.
    cy.get('[data-cy="drive-sync-button"]').should("not.be.disabled");
  });

  it("should genuinely merge per-field instead of always letting remote win", () => {
    createUser(testUser);
    mockFirebaseAuth();
    upgradeToPremium();
    patchPrefs({ driveAutoSync: false });

    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    cy.intercept("GET", "**/api/drive/download-backup", {
      statusCode: 200,
      body: {
        content: JSON.stringify({
          version: "1.0",
          exportedAt: 0,
          metadata: { lastSyncAt: 0, deviceId: "remote_device", appVersion: "1.0.0" },
          data: {
            goals: [{
              id: "goal_conflict_1",
              userEmail: "drive-test@example.com",
              title: "Remote Title",
              normalizedTitle: "remote title",
              description: "Remote description",
              priority: "high",
              status: "active",
              progress: 50,
              context: "personal",
              createdAt: 1_000_000_000_000,
              updatedAt: 3_000_000_000_000,
              deleted: false,
              sourceDevice: "remote-device",
              syncVersion: 1,
            }],
            reviews: [],
            healthEntries: [],
            healthWorkouts: [],
            transactions: [],
            budgets: [],
            savingsGoals: [],
            events: [],
            notifications: [],
          },
        }),
      },
    }).as("downloadBackup");

    seedConflictingGoal();

    cy.visit("/settings");
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");
    cy.get('[data-cy="drive-sync-button"]').click({ force: true });

    cy.wait("@downloadBackup");
    cy.contains("Sync Conflict: goals", { timeout: 10000 }).should("be.visible");

    // Fixed: this used to be a "Merge Fields Manually" button that never
    // actually merged per field — it silently applied `{...local, ...remote}`
    // regardless of what the user picked. Now every diffed field has its own
    // Local/Drive choice; pick "Local Title" for title but leave every other
    // field (description, priority, progress) at its default (remote).
    cy.contains("Local Title").click();
    cy.contains("button", "Save Merged Version").click();

    cy.contains("Sync Conflict: goals").should("not.exist");

    // A genuine per-field merge must show the chosen local title alongside
    // the untouched remote description/priority — not all-local or all-remote.
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("goals", "readonly");
          const getReq = tx.objectStore("goals").get("goal_conflict_1");
          getReq.onsuccess = () => {
            const goal = getReq.result;
            expect(goal.title, "title should keep the explicitly chosen local value").to.eq("Local Title");
            expect(goal.description, "description should keep the untouched remote value").to.eq("Remote description");
            db.close();
            resolve();
          };
        };
        req.onerror = () => resolve();
      });
    });
  });

  it("should walk through several conflicts once each and then finish, not loop between the first two", () => {
    createUser(testUser);
    mockFirebaseAuth();
    upgradeToPremium();
    patchPrefs({ driveAutoSync: false });

    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    const remoteGoal = (id: string) => ({
      id,
      userEmail: "drive-test@example.com",
      title: "Remote Title",
      normalizedTitle: "remote title",
      description: "Remote description",
      priority: "high",
      status: "active",
      progress: 50,
      context: "personal",
      createdAt: 1_000_000_000_000,
      updatedAt: 3_000_000_000_000,
      deleted: false,
      sourceDevice: "remote-device",
      syncVersion: 1,
    });
    cy.intercept("GET", "**/api/drive/download-backup", {
      statusCode: 200,
      body: {
        content: JSON.stringify({
          version: "1.0",
          exportedAt: 0,
          metadata: { lastSyncAt: 0, deviceId: "remote_device", appVersion: "1.0.0" },
          data: {
            goals: ["goal_conflict_1", "goal_conflict_2", "goal_conflict_3"].map(remoteGoal),
            reviews: [],
            healthEntries: [],
            healthWorkouts: [],
            transactions: [],
            budgets: [],
            savingsGoals: [],
            events: [],
            notifications: [],
          },
        }),
      },
    }).as("downloadBackup");
    cy.intercept("POST", "**/api/drive/upload-backup", { statusCode: 200, body: { success: true } });

    // Three goals changed on both sides since the last sync.
    seedConflictingGoal("goal_conflict_1");
    seedConflictingGoal("goal_conflict_2");
    seedConflictingGoal("goal_conflict_3");

    cy.visit("/settings");
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");
    cy.get('[data-cy="drive-sync-button"]').click({ force: true });
    cy.wait("@downloadBackup");

    // Each conflict is shown exactly once, in order. Resolving the second used to bring the first back.
    cy.contains("Conflict 1 of 3", { timeout: 10000 }).should("be.visible");
    cy.contains("button", "Keep Drive Version").click();
    cy.contains("Conflict 2 of 3").should("be.visible");
    cy.contains("button", "Keep Drive Version").click();
    cy.contains("Conflict 3 of 3").should("be.visible");
    cy.contains("button", "Keep Drive Version").click();

    cy.contains("Sync Conflict: goals").should("not.exist");
    cy.contains("All conflicts resolved").should("be.visible");
  });

  it("should keep the sync conflict dialog (mobile Drawer) open on Escape/outside-click and let resolution close it", () => {
    // Force the mobile Drawer (vaul) path — ResponsiveDialog switches to it
    // below the 768px useIsMobile() breakpoint — instead of the desktop
    // Radix Dialog exercised by the test above.
    cy.viewport(390, 844);

    createUser(testUser);
    mockFirebaseAuth();
    upgradeToPremium();
    patchPrefs({ driveAutoSync: false });

    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    // Same conflict shape as the desktop test above.
    cy.intercept("GET", "**/api/drive/download-backup", {
      statusCode: 200,
      body: {
        content: JSON.stringify({
          version: "1.0",
          exportedAt: 0,
          metadata: { lastSyncAt: 0, deviceId: "remote_device", appVersion: "1.0.0" },
          data: {
            goals: [{
              id: "goal_conflict_1",
              userEmail: "drive-test@example.com",
              title: "Remote Title",
              normalizedTitle: "remote title",
              description: "Remote description",
              priority: "high",
              status: "active",
              progress: 50,
              context: "personal",
              createdAt: 1_000_000_000_000,
              updatedAt: 3_000_000_000_000,
              deleted: false,
              sourceDevice: "remote-device",
              syncVersion: 1,
            }],
            reviews: [],
            healthEntries: [],
            healthWorkouts: [],
            transactions: [],
            budgets: [],
            savingsGoals: [],
            events: [],
            notifications: [],
          },
        }),
      },
    }).as("downloadBackup");

    cy.intercept("POST", "**/api/drive/upload-backup", { statusCode: 200, body: { success: true } });

    seedConflictingGoal();

    cy.visit("/settings");
    cy.viewport(390, 844);
    cy.get('[data-cy="drive-status"]', { timeout: 10000 }).should("contain", "Connected");
    cy.get('[data-cy="drive-sync-button"]').click({ force: true });

    cy.wait("@downloadBackup");

    cy.contains("Sync Conflict: goals", { timeout: 10000 }).should("be.visible");

    // Confirm we're actually exercising the vaul Drawer path, not the Radix
    // Dialog path the desktop test above covers.
    cy.get("[data-vaul-drawer]").should("exist");
    cy.get('[data-slot="dialog-content"]').should("not.exist");

    // Escape must not silently dismiss an unresolved conflict on mobile
    // either — the underlying Radix primitive vaul renders on top of still
    // receives onEscapeKeyDown, so this must behave the same as desktop.
    cy.get("body").type("{esc}");
    cy.contains("Sync Conflict: goals").should("be.visible");
    cy.get("[data-vaul-drawer]").should("exist");

    // Tapping the backdrop outside the drawer content must not dismiss it
    // either — same guarantee as desktop's onPointerDownOutside.
    cy.get("[data-vaul-overlay]").click(5, 5, { force: true });
    cy.contains("Sync Conflict: goals").should("be.visible");
    cy.get("[data-vaul-drawer]").should("exist");

    // Note: vaul's native swipe-down-to-dismiss gesture (blocked at the
    // source by `preventDismiss` -> `dismissible={false}` on Drawer.Root,
    // per vaul's own `onPress` bail-out: `if (!dismissible && !snapPoints)
    // return;`) isn't asserted here — vaul calls `setPointerCapture` on the
    // real pointer id inside that handler, which Cypress's synthetic
    // pointer events can't satisfy, so no drag ever registers regardless of
    // `dismissible`. That path was verified by reading vaul's source instead.

    // Explicitly resolving the conflict must still close the drawer normally.
    cy.get("button").contains("Keep Local Version").click();
    cy.contains("Sync Conflict: goals").should("not.exist");
  });
});
