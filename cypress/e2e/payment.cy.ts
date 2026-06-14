describe("Premium Payment Flow", () => {
  const testUser = {
    email: "payment-test@example.com",
    name: "Payment Tester",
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

  it("should successfully upgrade to premium via mock Razorpay flow", () => {
    createUser(testUser);

    // Intercept pricing request to ensure plans are available
    cy.intercept("GET", "**/api/premium/pricing", {
      statusCode: 200,
      body: {
        plans: {
          "premium-monthly": { name: "Monthly", actualPrice: 299, features: ["Advanced Analytics"] },
          "premium-yearly": { name: "Yearly", actualPrice: 2499, features: ["Advanced Analytics"] },
          "premium-lifetime": { name: "Lifetime", actualPrice: 9999, offerPrice: 5999, offerEnabled: true, features: ["Advanced Analytics"] },
        },
      },
    });

    cy.visit("/payments/upgrade?plan=premium-monthly", {
      onBeforeLoad(win) {
        type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
        type RazorpayOpts = { handler?: (r: RazorpayResponse) => void };
        (win as unknown as { Razorpay: unknown }).Razorpay = class {
          private options: RazorpayOpts;
          constructor(options: RazorpayOpts) {
            this.options = options;
          }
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

    // Block the real Razorpay script from loading and overwriting our mock
    cy.intercept("GET", "**/checkout.js", { body: "" });


    // Mock Create Order
    cy.intercept("POST", "/api/payment/create-order", {
      statusCode: 200,
      body: {
        orderId: "order_mock_123",
        amount: 29900, // paise
        currency: "INR",
      },
    }).as("createOrder");

    // Mock Verify Payment
    cy.intercept("POST", "/api/payment/verify", {
      statusCode: 200,
      body: { success: true },
    }).as("verifyPayment");

    cy.get('button').contains("Pay Now").click();

    // Contract guard: the plan/buyer are bound to the order server-side, so the
    // client must NOT send userId on create-order, and must send only the three
    // Razorpay-signed fields (no client-controlled plan) on verify.
    cy.wait("@createOrder").its("request.body").should((body) => {
      expect(body).to.have.property("planId", "premium-monthly");
      expect(body).to.not.have.property("userId");
    });
    cy.wait("@verifyPayment").its("request.body").should((body) => {
      expect(body).to.have.keys([
        "razorpay_order_id",
        "razorpay_payment_id",
        "razorpay_signature",
      ]);
    });

    // Verify success dialog appears
    cy.contains("Premium Activated").should("be.visible");
    cy.get('button').contains("Continue").click();

    // Verify we are redirected to home
    cy.url().should("eq", Cypress.config("baseUrl") + "/");
  });
});
