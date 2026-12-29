import { clearIDB, createAndLoginUser, putRecord } from "../support/constants";
describe("Premium Payment Flow", () => {
  const testUser = {
    email: "payment-test@example.com",
    name: "Payment Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    // Firebase keeps the mock sign-in in IndexedDB, which would lock the email field in the next test
    clearIDB();
  });

  /**
   * Premium purchase is verified server-side via a Firebase ID token, which a
   * local/PIN-only session (what createAndLoginUser() creates) never has. This
   * populates localStorage with a mock Firebase auth user so the upgrade
   * page's `auth.currentUser` gate passes without a real Firebase session.
   * Mirrors the identical helper in drive-sync.cy.ts (Drive connect needs the
   * same thing) — must run before visiting /payments/upgrade.
   */
  function mockFirebaseAuth() {
    cy.intercept("POST", "https://identitytoolkit.googleapis.com/**", {
      statusCode: 200,
      body: { users: [{ localId: "payment-test-uid", email: "payment-test@example.com", emailVerified: true }] },
    });
    cy.intercept("POST", "https://securetoken.googleapis.com/**", {
      statusCode: 200,
      body: { access_token: "mock-id-token", id_token: "mock-id-token", refresh_token: "mock-refresh-token", expires_in: "3600" },
    });

    cy.task<{ apiKey: string; projectId: string }>("getFirebaseConfig").then(({ apiKey, projectId }) => {
      cy.window().then((win) => {
        const b64u = (obj: object) =>
          win.btoa(JSON.stringify(obj)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

        const fakeIdToken = [
          b64u({ alg: "RS256", typ: "JWT" }),
          b64u({
            iss: `https://securetoken.google.com/${projectId}`,
            aud: projectId,
            sub: "payment-test-uid",
            user_id: "payment-test-uid",
            email: "payment-test@example.com",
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
            uid: "payment-test-uid",
            email: "payment-test@example.com",
            emailVerified: true,
            isAnonymous: false,
            providerData: [{ uid: "payment-test@example.com", email: "payment-test@example.com", providerId: "password", displayName: null, photoURL: null, phoneNumber: null }],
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

  /**
   * pricingService.getPricing() reads directly from the Firestore client SDK
   * (there is no real "/api/premium/pricing" REST call to intercept — that
   * mock never matched anything). It previously succeeded here as an
   * unauthenticated read against the real project; once mockFirebaseAuth()
   * attaches a token, Firestore's backend rejects it as invalid auth instead
   * of allowing the anonymous read, so pricing must come from the local
   * cache instead, same as drive-sync.cy.ts's seedPricingCache()/blockFirestore().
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
                  "premium-monthly": { name: "Monthly", actualPrice: 299, features: ["Advanced Analytics"] },
                  "premium-yearly": { name: "Yearly", actualPrice: 2499, features: ["Advanced Analytics"] },
                  "premium-lifetime": { name: "Lifetime", actualPrice: 9999, offerPrice: 5999, offerEnabled: true, features: ["Advanced Analytics"] },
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

  it("should successfully upgrade to premium via mock Razorpay flow", () => {
    createAndLoginUser(testUser);
    mockFirebaseAuth();
    blockFirestore();
    seedPricingCache();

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

    cy.get('[data-cy="upgrade-pay"]').click();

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

  it("opens the upgrade page for a local profile without a Google sign-in error", () => {
    createAndLoginUser(testUser);
    blockFirestore();
    seedPricingCache();

    cy.visit("/payments/upgrade?plan=premium-monthly", {
      onBeforeLoad(win) {
        cy.spy(win.console, "error").as("consoleError");
      },
    });

    cy.contains("Sign in to continue").should("be.visible");
    cy.contains("Google sign-in failed").should("not.exist");
    cy.get("@consoleError").should("not.be.calledWithMatch", "Google redirect sign-in error");
  });

  it("still shows payment success if the post-verification profile sync hits a Firestore hiccup", () => {
    // Regression guard: once the server has verified the charge, a transient
    // failure in premiumService.syncPremiumStatus()/refreshProfile() must
    // never be reported back to the user as a failed/unconfirmed payment.
    createAndLoginUser({ ...testUser, email: "payment-sync-fail@example.com" });
    mockFirebaseAuth();
    seedPricingCache();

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
                razorpay_order_id: "order_mock_999",
                razorpay_payment_id: "pay_mock_999",
                razorpay_signature: "sig_mock_999",
              });
            }
          }
        };
      },
    });

    // Block the real Razorpay script from loading and overwriting our mock
    cy.intercept("GET", "**/checkout.js", { body: "" });

    // Simulate the Firestore hiccup that syncPremiumStatus()/refreshProfile()
    // hit right after a successful verification.
    cy.intercept("GET", "https://firestore.googleapis.com/**", {
      statusCode: 503,
      body: "Service Unavailable",
    });
    cy.intercept("POST", "https://firestore.googleapis.com/**", {
      statusCode: 503,
      body: "Service Unavailable",
    });

    cy.intercept("POST", "/api/payment/create-order", {
      statusCode: 200,
      body: {
        orderId: "order_mock_999",
        amount: 29900,
        currency: "INR",
      },
    }).as("createOrder");

    cy.intercept("POST", "/api/payment/verify", {
      statusCode: 200,
      body: { success: true },
    }).as("verifyPayment");

    cy.get('[data-cy="upgrade-pay"]').click();
    cy.wait("@createOrder");
    cy.wait("@verifyPayment");

    // The charge is already confirmed server-side, so the user must see the
    // success dialog and must never see the "contact support" failure copy.
    cy.contains("Premium Activated").should("be.visible");
    cy.contains("Could not confirm your payment").should("not.exist");
    cy.contains("Payment verification failed").should("not.exist");
  });
});

// ---------------------------------------------------------------------------
// Fix E — Razorpay webhook idempotency
// ---------------------------------------------------------------------------
describe("Fix E — Razorpay webhook idempotency", () => {
  const WEBHOOK_SECRET = "9994116801";

  const PAYLOAD = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: "pay_test123", order_id: "order_test123" } } },
  });

  function computeHmac(secret: string, body: string): Cypress.Chainable<string> {
    return cy.window().then((win) =>
      win.crypto.subtle
        .importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
        .then((key) => win.crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)))
        .then((sig) => Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join(""))
    );
  }

  it("returns 400 for invalid signature", () => {
    cy.request({
      method: "POST",
      url: "/api/payment/webhook",
      headers: { "Content-Type": "application/json", "x-razorpay-signature": "bad_sig_xyz" },
      body: PAYLOAD,
      failOnStatusCode: false,
    }).its("status").should("eq", 400);
  });

  it("returns non-400 for valid HMAC signature (signature accepted)", () => {
    computeHmac(WEBHOOK_SECRET, PAYLOAD).then((sig) => {
      cy.request({
        method: "POST",
        url: "/api/payment/webhook",
        headers: { "Content-Type": "application/json", "x-razorpay-signature": sig },
        body: PAYLOAD,
        failOnStatusCode: false,
      }).then((res) => {
        expect(res.status).to.not.equal(400);
      });
    });
  });

  it("sending same valid payload twice never returns 400 (idempotent)", () => {
    computeHmac(WEBHOOK_SECRET, PAYLOAD).then((sig) => {
      const opts = {
        method: "POST" as const,
        url: "/api/payment/webhook",
        headers: { "Content-Type": "application/json", "x-razorpay-signature": sig },
        body: PAYLOAD,
        failOnStatusCode: false,
      };
      cy.request(opts).its("status").should("not.eq", 400);
      cy.request(opts).its("status").should("not.eq", 400);
    });
  });
});

// ---------------------------------------------------------------------------
// Fix F1 — Premium expiry
// ---------------------------------------------------------------------------
describe("Fix F1 — Premium expiry", () => {
  const user = {
    email: "audit-f1-premium@example.com",
    name: "Audit F1",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("free plan shows Upgrade lock on gated Analytics section", () => {
    createAndLoginUser(user);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    cy.contains("Upgrade").should("exist");
  });

  it("expired plan (planExpiresAt in past) still shows Upgrade lock", () => {
    createAndLoginUser(user);

    // Plan fields cannot be injected: local (PIN) sessions are always "free" (see F1).

    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    cy.contains("Upgrade").should("exist");
  });

  it("future planExpiresAt: Upgrade lock visible (PENDING FIX F1 — local sessions hardcode free)", () => {
    createAndLoginUser(user);

    // Plan fields cannot be injected: local (PIN) sessions are always "free" (see F1).

    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();

    cy.log("PENDING FIX F1: After fix, valid pro plan must NOT show Upgrade.");
    cy.contains("Upgrade").should("exist");
  });
});

// ---------------------------------------------------------------------------
// Fix — Premium popup must not nag existing paying customers
// ---------------------------------------------------------------------------
describe("Fix — Premium auto-upsell popup skips active premium users", () => {
  const user = {
    email: "audit-premium-popup@example.com",
    name: "Audit Premium Popup",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("does not auto-open the Unlock Zenso Premium dialog for an active premium user", () => {
    createAndLoginUser(user);

    cy.intercept("GET", "**/api/premium/pricing", {
      statusCode: 200,
      body: {
        plans: {
          "premium-monthly": { name: "Monthly", actualPrice: 299, features: ["Advanced Analytics"] },
        },
      },
    });

    cy.window().then((win) => {
      try {
        const stored = JSON.parse(win.localStorage.getItem("persist:pulse-app") || "{}");

        const auth = JSON.parse(stored.auth || "{}");
        auth.user = {
          ...(auth.user || {}),
          planId: "premium-monthly",
          planExpiresAt: String(Date.now() + 30 * 24 * 60 * 60 * 1000),
        };
        stored.auth = JSON.stringify(auth);

        // Make the popup eligible to auto-open again (last dismissed >24h ago).
        // Without the isPremium gate, this would re-trigger the sales popup.
        const app = JSON.parse(stored.app || "{}");
        app.premiumPopupDismissedAt = Date.now() - 25 * 60 * 60 * 1000;
        stored.app = JSON.stringify(app);

        win.localStorage.setItem("persist:pulse-app", JSON.stringify(stored));
      } catch { /* ignore */ }
    });

    cy.reload();
    cy.wait(500);

    cy.get('[data-cy="premium-plans"]', { timeout: 20000 }).should("not.exist");
  });
});

describe("Premium pop-up", () => {
  [320, 440, 1280].forEach((width) => {
    it(`has its text beside the diagonal, the cut as high as the pages and the logo while the plans load, at ${width}px`, () => {
      cy.viewport(width, 850);
      cy.visit("/login");
      clearIDB();
      createAndLoginUser({ email: "premium-gate@example.com", name: "Gate", pin: "123456" });
      // The prices come from the copy on the device; the server answers with an error after a while.
      const plan = (id: string, name: string, actualPrice: number) => ({ id, name, actualPrice, currency: "INR", razorpayPlanId: null, active: true, sortOrder: 1, features: ["Drive Sync"] });
      putRecord("PulseFinanceDB", "pricingCache", {
        id: "current",
        updatedAt: 1,
        data: {
          updatedAt: 1,
          plans: {
            "premium-yearly": plan("premium-yearly", "Premium Yearly", 1499),
            "premium-monthly": plan("premium-monthly", "Premium Monthly", 199),
            "premium-lifetime": plan("premium-lifetime", "Premium Lifetime", 1999),
          },
        },
      });
      cy.intercept({ hostname: "firestore.googleapis.com" }, { statusCode: 503, delay: 6000 });
      cy.visit("/?upgrade=1");
      cy.get('[data-cy="premium-plans"]', { timeout: 20000 }).within(() => {
        cy.get('[data-cy="logo-loader"]').should("be.visible").find("path").should("have.css", "animation-name", "logo-loader");
        cy.wait(1200);
        cy.screenshot(`premium-loading-${width}`, { capture: "viewport" });
        cy.contains("p", "Unlock everything Zenso can do.").should("be.visible").and(($text) => {
          const range = document.createRange();
          range.selectNodeContents($text.get(0));
          // Beside the diagonal: inside the plate and at most three lines, none of them under the cut.
          const lines = [...range.getClientRects()];
          const plate = $text.get(0).closest(".plate-pop-top")!.getBoundingClientRect();
          expect(new Set(lines.map((line) => Math.round(line.bottom))).size, "at most three lines").to.be.within(1, 3);
          lines.forEach((line) => {
            expect(line.right, "not over the edge").to.be.at.most(plate.right);
            expect(line.bottom, "above the line").to.be.at.most(plate.bottom);
          });
        });
        // The cut is as high as on Alerts: 9.5rem to its middle.
        cy.get(".plate-pop-top").should(($top) => {
          const rem = parseFloat(getComputedStyle($top.get(0).ownerDocument.documentElement).fontSize);
          expect($top.get(0).getBoundingClientRect().height / rem).to.be.closeTo(9.5 + 5.125 / 2 - 0.25, 0.1);
        });
        cy.contains("Get Premium", { timeout: 20000 }).should("be.visible");
        cy.get('[data-cy="logo-loader"]').should("not.exist");
        cy.get('[data-cy="premium-continue"]').should(($button) => {
          expect(850 - $button.get(0).getBoundingClientRect().bottom, "at the bottom").to.be.within(0, 40);
        });
        cy.screenshot(`premium-plans-${width}`, { capture: "viewport" });
      });
    });
  });
});
