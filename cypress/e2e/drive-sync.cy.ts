describe("Google Drive Sync Flow", () => {
  const testUser = {
    email: "drive-test@example.com",
    name: "Drive Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
  });

  function createUser(user: { email: string; name: string; pin: string }) {
    cy.visit("/onboarding");
    cy.get('[data-cy="onboarding-next-button"]').click();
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

    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    cy.intercept("POST", "**/oauth2.googleapis.com/token", {
      statusCode: 200,
      body: {
        access_token: "mock_access_token",
        expires_in: 3600,
        scope: "https://www.googleapis.com/auth/drive.file",
        token_type: "Bearer",
      },
    }).as("googleToken");

    cy.intercept("GET", "**/drive/v3/files?*", {
      statusCode: 200,
      body: {
        files: [],
      },
    }).as("searchBackup");

    cy.intercept("POST", "**/upload/drive/v3/files*", {
      statusCode: 200,
      body: {
        id: "mock_file_id",
        name: "pulse-backup.json",
      },
    }).as("uploadBackup");

    cy.visit("/settings");
    cy.wait("@checkConnection");
    cy.get('button').contains("Backup").click();

    cy.wait("@googleToken");
    cy.wait("@searchBackup");
    cy.wait("@uploadBackup");

    cy.contains("Backup successful").should("be.visible");
  });

  it("should successfully restore data from Google Drive", () => {
    createUser(testUser);
    upgradeToPremium();

    cy.intercept("GET", "**/api/drive/access-token", {
      statusCode: 200,
      body: { accessToken: "mock_access_token", expiry: 3600 },
    }).as("checkConnection");

    cy.intercept("POST", "**/oauth2.googleapis.com/token", {
      statusCode: 200,
      body: {
        access_token: "mock_access_token",
        expires_in: 3600,
        token_type: "Bearer",
      },
    }).as("googleToken");

    cy.intercept("GET", "**/drive/v3/files?*", {
      statusCode: 200,
      body: {
        files: [{ id: "mock_file_id", name: "pulse-backup.json" }],
      },
    }).as("searchBackup");

    cy.intercept("GET", "**/drive/v3/files/mock_file_id?alt=media", {
      statusCode: 200,
      body: JSON.stringify({
        version: "1.0.0",
        data: {
          goals: [{ title: "Restored Goal", status: "active" }],
        },
      }),
    }).as("downloadBackup");

    cy.visit("/settings");
    cy.wait("@checkConnection");
    cy.get('button').contains("Restore").click();

    cy.wait("@googleToken");
    cy.wait("@searchBackup");
    cy.wait("@downloadBackup");

    cy.contains("Restore successful").should("be.visible");
  });
});
