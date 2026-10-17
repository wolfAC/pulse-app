import { clearIDB } from "../support/constants";

describe("Google Drive Sync Flow", () => {
  const testUser = {
    email: "drive-test@example.com",
    name: "Drive Tester",
    pin: "123456",
  };

  beforeEach(() => {
    // Cypress clears localStorage between tests but not IndexedDB (session, prefs, data)
    clearIDB();
  });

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
    cy.intercept("GET", "**/api/premium/pricing", {
      statusCode: 200,
      body: {
        plans: {
          "premium-monthly": { name: "Monthly", actualPrice: 299, features: ["Advanced Analytics"] },
        },
      },
    });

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

    cy.get('button').contains("Pay Now").click();
    cy.wait("@createOrder");
    cy.wait("@verifyPayment");
    cy.contains("Premium Activated").should("be.visible");
    cy.get('button').contains("Continue").click();
  }

  it("should successfully backup data to Google Drive", () => {
    createUser(testUser);
    upgradeToPremium();

    // Mock the connection check to return 200 so isConnected becomes true
    // and the Backup/Restore buttons are rendered.
    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    // Mock the internal upload-backup API route used by backupNow()
    cy.intercept("POST", "**/api/drive/upload-backup", {
      statusCode: 200,
      body: { success: true },
    }).as("uploadBackup");

    cy.visit("/settings");
    // Wait for the Drive section to show connected state before clicking
    cy.contains("Connected to Google Drive", { timeout: 10000 }).should("exist");
    // Payment dialog may leave scroll-lock on body after client-side nav; force click
    cy.get('button').contains("Backup").click({ force: true });

    cy.wait("@uploadBackup");

    cy.contains("Backup uploaded successfully").should("be.visible");
  });

  it("should successfully restore data from Google Drive", () => {
    createUser(testUser);
    upgradeToPremium();

    // Mock the connection check to return 200 so isConnected becomes true
    // and the Backup/Restore buttons are rendered.
    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    // Mock the internal download-backup API route used by restoreNow()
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

    cy.visit("/settings");
    // Wait for the Drive section to show connected state before clicking
    cy.contains("Connected to Google Drive", { timeout: 10000 }).should("exist");
    // Payment dialog may leave scroll-lock on body after client-side nav; force click
    cy.get('button').contains("Restore").click({ force: true });

    cy.wait("@downloadBackup");

    cy.contains("Restored").should("be.visible");
  });
});
