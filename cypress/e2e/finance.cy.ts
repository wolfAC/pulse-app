import { actAsPremium } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";
import { selectMonthYear } from "../support/date-picker";

// A searchable picker (a dialog on desktop, a sheet on phones), not a Radix Select.
function pickFromPicker(triggerSelector: string, label: string) {
  cy.get(triggerSelector, { timeout: 10000 }).click();
  cy.get('[role="option"]').contains(label).click();
}

// Category is a searchable picker (a dialog on desktop, a sheet on phones), not a Radix Select.
function selectCategory(label: string) {
  cy.get('[data-cy="transaction-category-select"]', { timeout: 10000 }).click();
  cy.get('[role="option"]').contains(label).click();
}

describe("Finance Management", () => {
  const testUser = {
    email: "finance-test@example.com",
    name: "Finance Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("slides the marker to the open tab, and the tab names keep their places", () => {
    cy.viewport(1280, 800);
    createAndLoginUser(testUser);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"][data-glide]', { timeout: 20000 }).contains('[role="tab"]', "Analytics").then(($last) => {
      const before = $last.get(0).getBoundingClientRect().left;
      cy.get('[data-cy="page-tabs"]').contains('[role="tab"]', "Commitments").click();
      cy.get('[data-cy="page-tabs"]').should(($tabs) => {
        const open = $tabs.find('[data-state="active"]').get(0).getBoundingClientRect();
        const marker = $tabs.find(".glider").get(0).getBoundingClientRect();
        expect(marker.left).to.be.closeTo(open.left, 1);
        expect(marker.width).to.be.closeTo(open.width, 1);
        expect($last.get(0).getBoundingClientRect().left, "names stay").to.be.closeTo(before, 1);
      });
    });
  });

  it("should show validation errors and prevent saving invalid transactions", () => {
    createAndLoginUser(testUser);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");
    cy.get('[data-cy="finance-add-button"]').click();

    // Clearing the amount back to 0 keeps Save disabled, but no longer shows
    // an inline error until the user enters something invalid (non-empty).
    // Timeout bumped: this is the first element touched right after the
    // dialog-opening click, which can occasionally be slow to mount in dev
    // mode (see selectOption's comment above for the same allowance).
    cy.get('[data-cy="currency-amount-input"]', { timeout: 10000 }).type("100").clear();
    cy.contains("Amount must be greater than zero").should("not.exist");
    // The dialog submit button has form="finance-transaction-form" — use that to avoid
    // matching the background empty-state "Add Transaction" button
    cy.get('button[form="finance-transaction-form"]').should("be.disabled");

    // The finance sheet has no Cancel button; dismiss it with Escape.
    cy.get("body").type("{esc}");
  });

  it("should prevent creating duplicate transactions", () => {
    createAndLoginUser(testUser);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");
    cy.get('[data-cy="finance-add-button"]').click();

    // Create first transaction
    cy.get('[data-cy="currency-amount-input"]', { timeout: 10000 }).type("100");
    selectCategory("Shopping");
    cy.get('button[form="finance-transaction-form"]').should("not.be.disabled").click();

    // After save, router.back() resets activeTab — re-click Transactions tab.
    // The dialog's close (FinanceDialogInner.handleClose in finance-dialog.tsx)
    // fires onOpenChange/router.back() on a 200ms (desktop) / 350ms (mobile)
    // timer so the close animation can finish, and that back-navigation is
    // what resets activeTab. Waiting out that known, fixed delay first means
    // our own tab click below can't be raced and clobbered by it.
    cy.wait(400);
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");

    // Try to create duplicate
    cy.get('[data-cy="finance-add-button"]').click();
    cy.get('[data-cy="currency-amount-input"]', { timeout: 10000 }).type("100");
    selectCategory("Shopping");
    cy.get('button[form="finance-transaction-form"]').should("not.be.disabled").click();

    // Verify duplicate toast
    cy.contains("Duplicate Record").should("be.visible");
    cy.contains("This transaction already exists.").should("be.visible");
  });

  it("should manage budgets", () => {
    createAndLoginUser(testUser);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Budgets").click();

    // Add Budget — category Select (data-cy added to SelectTrigger), then CurrencyInput for limit
    cy.get('[data-cy="finance-add-button"]').click();
    pickFromPicker('[data-cy="budget-category-select"]', "Food & Dining");
    cy.get('#finance-budget-form-limit').type("500");
    cy.get('button[form="finance-budget-form"]').should("not.be.disabled").click();

    // Feedback: create success toast
    cy.contains("Budget added").should("be.visible");
    cy.get('[data-cy="budget-item"]').should("contain", "Food & Dining");
    // Budget row: what is left, the limit, a level for the share spent, no raw month ("2026-10")
    cy.get('[data-cy="budget-item"]').first().should("contain", "left").and("contain", "of ₹500");
    cy.get('[data-cy="budget-item"]').first().find('[role="progressbar"][aria-label*="percent spent"]').should("exist");
    cy.get('[data-cy="budget-item"]').first().find('[data-cy="budget-daily"]').should("contain", "a day");
    cy.get('[data-cy="budget-item"]').first().invoke("text").should("not.match", /\d{4}-\d{2}/);

    // The create dialog's close is delayed (finance-dialog.tsx
    // FinanceDialogInner.handleClose fires router.back() ~200ms after Save so
    // the close animation can finish). Wait it out before navigating to Edit,
    // for the same reason as the other "resets activeTab" waits in this file
    // — a late router.back() here would race the edit navigation itself.
    cy.wait(400);

    // Edit Budget — navigates to an intercepted (@modal) route, which can take
    // longer than the default command timeout to compile/mount in dev mode
    // (same pattern/timeout used elsewhere in this suite, e.g. drive-sync.cy.ts,
    // insights.cy.ts, stress.cy.ts).
    cy.get('[data-cy="budget-edit-button"]').first().click();
    cy.get('#finance-budget-form-limit', { timeout: 10000 }).clear().type("600");
    cy.get('button[form="finance-budget-form"]').should("not.be.disabled").click();
    // Feedback: update success toast
    cy.contains("Budget updated").should("be.visible");
    cy.get('[data-cy="budget-item"]').should("contain", "600");

    // The edit dialog's own close is delayed the same way (see the activeTab
    // race comments above) — router.back() firing late can land right as we
    // open the row and remount the page, wiping out the AlertDialog's
    // freshly-toggled open state before it ever paints. Wait it out first.
    cy.wait(400);

    // Delete Budget
    cy.get('[data-cy="budget-edit-button"]').first().click();
    cy.get('[data-cy="budget-delete-button"]', { timeout: 10000 }).click();
    cy.get('[data-cy="budget-confirm-delete"]', { timeout: 10000 }).click();
    // Feedback: delete success toast
    cy.contains("Budget deleted").should("be.visible");
    cy.get('[data-cy="budget-item"]').should("not.exist");
  });

  it("allows selecting a different month and year when creating a budget", () => {
    createAndLoginUser(testUser);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Budgets").click();

    // Regression: the Month field used a native <input type="month"> popup
    // opened via showPicker(). It's a real, reported bug — the popup doesn't
    // work at all in Firefox (poor/incomplete native support for
    // type="month"), and native popups are unreliable across browsers in
    // general. DateFilter's "month" variant is now a fully custom Popover
    // (year nav + a plain button grid of months) — no native browser widget
    // involved, so it behaves identically everywhere.
    cy.get('[data-cy="finance-add-button"]').click();
    // Guard with a generous timeout before handing off to the shared
    // selectMonthYear helper — this is the first element touched right after
    // the dialog-opening click, which can occasionally be slow to mount in
    // dev mode (same allowance used elsewhere in this suite).
    cy.get('[data-cy="budget-month-input"]', { timeout: 10000 }).should("exist");
    selectMonthYear('[data-cy="budget-month-input"]', "2027-11");
    cy.get('[data-cy="budget-month-input"]').should("contain", "November 2027");

    pickFromPicker('[data-cy="budget-category-select"]', "Food & Dining");
    cy.get('#finance-budget-form-limit').type("400");
    cy.get('button[form="finance-budget-form"]').should("not.be.disabled").click();
    cy.contains("Budget added").should("be.visible");
  });

  it("shows budget vs actual spend on the Analytics tab, tracking its month/year filter", () => {
    createAndLoginUser(testUser);
    actAsPremium();
    cy.visit("/finance");

    // Regression: the Analytics tab's month+year filter only ever drove
    // transaction-based charts — it never touched budgets at all, so it had
    // no visible effect on anything a user would call their "budget".
    cy.get('[data-cy="page-tabs"]').contains("Budgets").click();
    cy.get('[data-cy="finance-add-button"]').click();
    pickFromPicker('[data-cy="budget-category-select"]', "Food & Dining");
    cy.get('#finance-budget-form-limit').type("500");
    cy.get('button[form="finance-budget-form"]').should("not.be.disabled").click();
    cy.contains("Budget added").should("be.visible");

    // The dialog closes on a delayed timer (see FinanceDialogInner.handleClose
    // in finance-dialog.tsx: onOpenChange/router.back() fires 200ms after
    // Save so the close animation can finish), and that router.back() is what
    // resets activeTab back to "overview" — same race documented elsewhere in
    // this suite (e.g. "should prevent creating duplicate transactions").
    // Reproduced concretely here: without the wait, this test intermittently
    // ended up back on the Budgets "Create Budget" dialog instead of the
    // Transactions one, because the reset landed after this tab click instead
    // of before it. Waiting out the known, fixed delay first means our own
    // tab click below can't be raced and clobbered by it.
    cy.wait(400);
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");
    cy.get('[data-cy="finance-add-button"]').click();
    cy.get('[data-cy="currency-amount-input"]', { timeout: 10000 }).type("150");
    selectCategory("Food & Dining");
    cy.get('button[form="finance-transaction-form"]').should("not.be.disabled").click();
    cy.contains("Transaction added").should("be.visible");

    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    // Scope to this specific card — "Food & Dining" and its amounts also
    // appear (off-screen but still mounted) in the Budgets tab's own view.
    cy.get('[data-cy="budget-vs-actual"]')
      .scrollIntoView()
      .should("be.visible")
      .within(() => {
        cy.contains(/Food & Dining/).should("be.visible");
        cy.contains(/₹\s*150\s*\/\s*₹\s*500/).should("be.visible");
      });
  });

  it("should format currency correctly in transactions", () => {
    createAndLoginUser(testUser);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");
    cy.get('[data-cy="finance-add-button"]').click();

    // Default currency is INR — test INR formatting (Indian numbering system)
    cy.get('[data-cy="currency-amount-input"]', { timeout: 10000 }).type("123456");
    cy.get('[data-cy="currency-amount-input"]').should("have.value", "1,23,456");

    // The finance sheet has no Cancel button; dismiss it with Escape.
    cy.get("body").type("{esc}");
  });

  it("should manage transactions", () => {
    createAndLoginUser(testUser);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");

    // Add Transaction
    cy.get('[data-cy="finance-add-button"]').click();
    cy.get('[data-cy="currency-amount-input"]', { timeout: 10000 }).type("100");
    selectCategory("Shopping");
    cy.get('button[form="finance-transaction-form"]').should("not.be.disabled").click();

    // After save, router.back() resets activeTab — re-click Transactions tab.
    // See the comment on the equivalent step in "should prevent creating
    // duplicate transactions" for why the wait is needed (not arbitrary — it
    // matches finance-dialog.tsx's own coded close-animation delay).
    cy.wait(400);
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="transaction-item"]').should("contain", "Shopping");

    // Filter by Type
    cy.get('[data-cy="finance-filter-button"]').click();
    cy.get('[data-cy="finance-type-filter-expense"]').click();
    cy.get('[data-cy="finance-filter-done"]').click();
    cy.get('[data-cy="finance-filter"]').should("not.exist");
    cy.get('[data-cy="transaction-item"]').should("exist");

    // Delete Transaction
    cy.get('[data-cy="transaction-open"]').first().click();
    cy.get('[data-cy="transaction-delete-button"]').click();
    cy.get('[data-cy="transaction-confirm-delete"]', { timeout: 10000 }).click();
    cy.get('[data-cy="transaction-item"]').should("not.exist");
  });

  it("allows editing all fields of an existing transaction, not just the note", () => {
    createAndLoginUser(testUser);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");

    // Add Transaction
    cy.get('[data-cy="finance-add-button"]').click();
    cy.get('[data-cy="currency-amount-input"]', { timeout: 10000 }).type("100");
    selectCategory("Shopping");
    cy.get('button[form="finance-transaction-form"]').should("not.be.disabled").click();

    // After save, router.back() resets activeTab — re-click Transactions tab.
    // See the comment on the equivalent step in "should prevent creating
    // duplicate transactions" for why the wait is needed (not arbitrary — it
    // matches finance-dialog.tsx's own coded close-animation delay).
    cy.wait(400);
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="transaction-item"]').should("contain", "Shopping");

    // Open the Edit dialog — regression guard for the bug where every field
    // except Note was disabled while editing, even though the dialog says
    // "Edit Transaction" / "Save Changes". Timeout bumped: this is the first
    // element touched right after the dialog-opening click.
    cy.get('[data-cy="transaction-open"]').first().click();
    cy.get('[data-cy="transaction-edit-button"]').click();
    cy.contains("How much?", { timeout: 10000 }).should("be.visible");
    cy.get('[data-cy="transaction-category-select"]').should("not.be.disabled");
    cy.get('[data-cy="currency-amount-input"]').should("not.be.disabled");
    cy.get('[data-cy="transaction-date-input"]').should("not.be.disabled");

    // Actually change the amount and category, then save the edit
    cy.get('[data-cy="currency-amount-input"]').clear().type("250");
    selectCategory("Food & Dining");
    cy.get('button[form="finance-transaction-form"]').should("not.be.disabled").click();

    // Success toast, and the edit actually persisted. Same delayed-close
    // activeTab race as the earlier "re-click Transactions tab" steps.
    cy.contains("Transaction updated").should("be.visible");
    cy.wait(400);
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="transaction-item"]')
      .should("contain", "Food & Dining")
      .and("contain", "250");
  });

  it("should manage savings goals", () => {
    createAndLoginUser(testUser);
    cy.visit("/finance");
    // Savings goals and commitments share one tab; "Add New" asks which one.
    cy.get('[data-cy="page-tabs"]').contains("Commitments").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add commitment");

    // Add Savings Goal
    cy.get('[data-cy="finance-add-button"]').click();
    cy.get('[data-cy="add-choose-savings"]').click();
    cy.get('input[placeholder="Emergency Fund"]', { timeout: 10000 }).type("New Car");
    cy.get('[data-cy="savings-target-amount-input"]').type("10000");
    cy.get('button[form="finance-savings-form"]').should("not.be.disabled").click();

    // Savings goals are listed on the Budgets tab.
    cy.wait(400);
    cy.get('[data-cy="page-tabs"]').contains("Budgets").click();
    cy.get('[data-cy="savings-card"]').should("contain", "New Car").and("contain", "to go").find("button").click();

    // Open contribution UI (hidden by default), then add contribution
    cy.get('[data-cy="savings-open-contribution-button"]').click();
    cy.get('[data-cy="savings-contribution-input"]').type("1000");
    cy.get('[data-cy="savings-contribution-add-button"]').click();

    // Verify progress updated (1000/10000 = 10%); the contribution form closes after adding
    cy.get('[data-cy="savings-percent"]').should("have.text", "10%");
    cy.get('[data-cy="savings-contribution-input"]').should("not.exist");

    // Delete Savings Goal
    cy.get('[data-cy="savings-delete-button"]').click();
    cy.get('[data-cy="savings-confirm-delete"]', { timeout: 10000 }).click();
    cy.contains("New Car").should("not.exist");
  });

  it("should navigate between finance tabs", () => {
    createAndLoginUser(testUser);
    cy.visit("/finance");
    cy.contains("No savings goals yet").should("be.visible");
    cy.contains("No budgets yet").should("be.visible");

    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.url().should("include", "/finance");
    cy.get('[data-cy="finance-filter-button"]').should("be.visible");
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");

    cy.get('[data-cy="page-tabs"]').contains("Commitments").click();
    cy.contains("No payments yet").should("be.visible");
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add commitment");

    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");

    cy.get('[data-cy="page-tabs"]').contains("Budgets").click();
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add budget");
  });

  it("should add from the dock on mobile", () => {
    createAndLoginUser(testUser);
    // Set viewport BEFORE visiting so the phone layout is there from the start
    cy.viewport("iphone-xr");
    cy.visit("/finance");

    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    cy.get('[data-cy="finance-fab-button"]').should("have.attr", "aria-label", "Add expense");

    cy.get('[data-cy="page-tabs"]').contains("Budgets").click();
    cy.get('[data-cy="finance-fab-button"]').should("have.attr", "aria-label", "Add budget").click();
    cy.contains("How much may it cost?").should("be.visible");
  });
});

// ---------------------------------------------------------------------------
// Fix B1 — Finance month bucketing
// ---------------------------------------------------------------------------
describe("Fix B1 — Finance month bucketing", () => {
  const user = {
    email: "audit-b1-finance@example.com",
    name: "Audit B1",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("transaction with transactionDate in prior month is absent from current month filter", () => {
    createAndLoginUser(user);

    const now = new Date();
    const priorMonthYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const priorMonth = now.getMonth() === 0 ? 12 : now.getMonth();
    const priorMonthKey = `${priorMonthYear}-${String(priorMonth).padStart(2, "0")}`;
    const priorMonthFirstDay = `${priorMonthKey}-01`;
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const txn = db.transaction("transactions", "readwrite");
          txn.objectStore("transactions").add({
            id: `tx-b1-${Date.now()}`,
            userEmail: user.email,
            amount: 500,
            type: "expense",
            category: "Food",
            transactionDate: priorMonthFirstDay,
            counterParty: "B1-PriorMonth",
            note: "audit-b1",
            currency: "INR",
            createdAt: Date.now(),
            updatedAt: Date.now(),
            deleted: false,
            syncStatus: "pending",
            sourceDevice: "web",
            syncVersion: 1,
            duplicateKey: `audit-b1-${Date.now()}`,
          });
          txn.oncomplete = () => { db.close(); resolve(); };
          txn.onerror = () => { db.close(); resolve(); };
        };
        req.onerror = () => resolve();
      });
    });

    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();

    // Fixed: filtering now buckets by transactionDate (not createdAt), so a
    // transaction dated last month is absent from the current month's view
    // even though it was just created (createdAt = now).
    cy.contains("B1-PriorMonth").should("not.exist");

    // Note: this previously used `cy.get('input[type="month"]').invoke("val",
    // ...).trigger("change", ...)`, which never actually changed the filter —
    // jQuery's .val() doesn't go through React's tracked native setter, so
    // the "change" fired on a value React never saw as different. Both
    // assertions below passed before regardless of which month was selected,
    // silently testing nothing. Now that DateFilter's month variant is a
    // real Popover (see selectMonthYear), the interaction genuinely drives
    // the filter, confirming the transactionDate-based bucketing end to end.
    cy.get('[data-cy="finance-filter-button"]').click();
    selectMonthYear('[data-cy="transaction-month-filter"]', priorMonthKey);
    cy.get('[data-cy="finance-filter-done"]').click();
    cy.wait(500);
    cy.contains("B1-PriorMonth").should("exist");

    cy.get('[data-cy="finance-filter-button"]').click();
    selectMonthYear('[data-cy="transaction-month-filter"]', currentMonthKey);
    cy.get('[data-cy="finance-filter-done"]').click();
    cy.wait(500);
    cy.contains("B1-PriorMonth").should("not.exist");
  });
});

// ---------------------------------------------------------------------------
// Fix C1 & C2 — Soft-delete
// ---------------------------------------------------------------------------
describe("Fix C1 & C2 — Soft-delete", () => {
  const user = {
    email: "audit-c1-finance@example.com",
    name: "Audit C1",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("deleted transaction is absent from UI and has deleted=true in IDB", () => {
    createAndLoginUser(user);

    const txDate = new Date().toISOString().split("T")[0];
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const now = Date.now();
          const txn = db.transaction("transactions", "readwrite");
          txn.objectStore("transactions").add({
            id: `tx-c1-${now}`,
            userEmail: user.email,
            amount: 250,
            type: "expense",
            category: "Shopping",
            transactionDate: txDate,
            counterParty: "C1-DeleteTest",
            note: "audit-c1",
            currency: "INR",
            createdAt: now,
            updatedAt: now,
            deleted: false,
            syncStatus: "pending",
            sourceDevice: "web",
            syncVersion: 1,
            duplicateKey: `audit-c1-${now}`,
          });
          txn.oncomplete = () => { db.close(); resolve(); };
          txn.onerror = () => { db.close(); resolve(); };
        };
        req.onerror = () => resolve();
      });
    });

    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="transaction-item"]').should("have.length.at.least", 1);

    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const txn = db.transaction("transactions", "readonly");
          const allReq = txn.objectStore("transactions").getAll();
          allReq.onsuccess = (e) => {
            const records = (e.target as IDBRequest).result as Array<{ id: string; deleted: boolean }>;
            const active = records.find((r) => !r.deleted);
            if (active) cy.wrap(active.id).as("txId");
          };
          txn.oncomplete = () => { db.close(); resolve(); };
        };
        req.onerror = () => resolve();
      });
    });

    cy.get('[data-cy="transaction-open"]').first().click();
    cy.get('[data-cy="transaction-delete-button"]').click();
    cy.get('[data-cy="transaction-confirm-delete"]', { timeout: 10000 }).click();
    cy.get('[data-cy="transaction-item"]').should("not.exist");

    cy.get("@txId").then((txId) => {
      cy.window().then((win) => {
        return new Cypress.Promise<void>((resolve) => {
          const req = win.indexedDB.open("PulseFinanceDB");
          req.onsuccess = () => {
            const db = req.result;
            const txn = db.transaction("transactions", "readonly");
            const getReq = txn.objectStore("transactions").get(txId as unknown as string);
            getReq.onsuccess = (e) => {
              const record = (e.target as IDBRequest).result as { deleted: boolean } | undefined;
              expect(record, "tombstone must exist").to.not.equal(undefined);
              expect(record?.deleted, "deleted must be true").to.equal(true);
            };
            txn.oncomplete = () => { db.close(); resolve(); };
          };
          req.onerror = () => resolve();
        });
      });
    });

    cy.reload();
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="transaction-item"]').should("not.exist");
  });
});

// ---------------------------------------------------------------------------
// Fix — Budgets & Transactions must aggregate the full transaction history,
// not an arbitrary <=50-row subset (useTransactions default limit=50/all=false)
// ---------------------------------------------------------------------------
describe("Fix — Finance uses full transaction history (not a capped subset)", () => {
  const user = {
    email: "audit-fullhistory-finance@example.com",
    name: "Audit FullHistory",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("Budgets spent total and Transactions list reflect all 60 transactions in the month, not just the first 50", () => {
    createAndLoginUser(user);

    const now = new Date();
    const txDate = now.toISOString().split("T")[0];
    const TOTAL_TX = 60;
    const AMOUNT_EACH = 100;

    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const txn = db.transaction("transactions", "readwrite");
          const store = txn.objectStore("transactions");
          for (let i = 0; i < TOTAL_TX; i++) {
            const createdAt = Date.now() + i;
            store.add({
              id: `tx-fullhistory-${i}-${createdAt}`,
              userEmail: user.email,
              amount: AMOUNT_EACH,
              type: "expense",
              category: "Food & Dining",
              transactionDate: txDate,
              counterParty: `FullHistory-${i}`,
              note: "audit-fullhistory",
              currency: "INR",
              createdAt,
              updatedAt: createdAt,
              deleted: false,
              syncStatus: "pending",
              sourceDevice: "web",
              syncVersion: 1,
              duplicateKey: `audit-fullhistory-${i}-${createdAt}`,
            });
          }
          txn.oncomplete = () => { db.close(); resolve(); };
          txn.onerror = () => { db.close(); resolve(); };
        };
        req.onerror = () => resolve();
      });
    });

    cy.visit("/finance");

    // Transactions tab: all 60 rows of the month are listed, not capped at the hook's old default of 50.
    cy.get('[data-cy="page-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="transaction-item"]').should("have.length", TOTAL_TX);
    cy.get('[data-cy="finance-filter-button"]').click();
    cy.get('[data-cy="finance-filter-done"]').should("contain", `${TOTAL_TX} transactions`).click();

    // Budgets tab: spent total for the category must sum all 60 transactions
    // (₹6,000), not an arbitrary <=50-row subset (which would under-report).
    cy.get('[data-cy="page-tabs"]').contains("Budgets").click();
    cy.get('[data-cy="finance-add-button"]').click();
    pickFromPicker('[data-cy="budget-category-select"]', "Food & Dining");
    cy.get('#finance-budget-form-limit').type("100000");
    cy.get('button[form="finance-budget-form"]').should("not.be.disabled").click();
    cy.contains("Budget added").should("be.visible");

    cy.get('[data-cy="budget-item"]')
      .should("contain", "Food & Dining")
      .and("contain", `${TOTAL_TX * AMOUNT_EACH}`.replace(/\B(?=(\d{3})+(?!\d))/g, ","));
  });
});
