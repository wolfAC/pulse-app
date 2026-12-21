/// <reference types="cypress" />
// ***********************************************
// This example commands.ts shows you how to
// create various custom commands and overwrite
// existing commands.
//
// For more comprehensive examples of custom
// commands please read more here:
// https://on.cypress.io/custom-commands
// ***********************************************
//
//
// -- This is a parent command --
// Cypress.Commands.add('login', (email, password) => { ... })
//
//
// -- This is a child command --
// Cypress.Commands.add('drag', { prevSubject: 'element'}, (subject, options) => { ... })
//
//
// -- This is a dual command --
// Cypress.Commands.add('dismiss', { prevSubject: 'optional'}, (subject, options) => { ... })
//
//
// -- This will overwrite an existing command --
// Cypress.Commands.overwrite('visit', (originalFn, url, options) => { ... })
//
// declare global {
//   namespace Cypress {
//     interface Chainable {
//       login(email: string, password: string): Chainable<void>
//       drag(subject: string, options?: Partial<TypeOptions>): Chainable<Element>
//       dismiss(subject: string, options?: Partial<TypeOptions>): Chainable<Element>
//       visit(originalFn: CommandOriginalFn, url: string, options: Partial<VisitOptions>): Chainable<Element>
//     }
//   }
// }

// ---------------------------------------------------------------------------
// Vercel Deployment Protection bypass (CI only)
// ---------------------------------------------------------------------------
// Against a protected Vercel preview, `cy.visit()` returns 401. When a bypass
// secret is supplied via `--env vercelBypass=<secret>`, send Vercel's bypass
// headers on every visit. `x-vercel-set-bypass-cookie` makes Vercel set a
// cookie so the app's own API/XHR requests pass too. Unset locally → no-op.
// `allowCypressEnv: false` blocks the sync `Cypress.env()`, so read it via `cy.env()` per visit.
type VisitArg = string | (Partial<Cypress.VisitOptions> & { url: string });
Cypress.Commands.overwrite<"visit">(
  "visit",
  (originalFn, url: VisitArg, options?: Partial<Cypress.VisitOptions>) =>
    // `.then()` defaults to a 4s timeout; let it wait as long as the visit itself may.
    cy.env(["vercelBypass"]).then({ timeout: Cypress.config("pageLoadTimeout") }, ({ vercelBypass }) => {
      const bypassHeaders: Record<string, string> = vercelBypass
        ? { "x-vercel-protection-bypass": vercelBypass, "x-vercel-set-bypass-cookie": "true" }
        : {};
      if (typeof url === "object" && url !== null) {
        return originalFn({ ...url, headers: { ...url.headers, ...bypassHeaders } });
      }
      return originalFn({ ...options, url: url as string, headers: { ...options?.headers, ...bypassHeaders } });
    }),
);

// ---------------------------------------------------------------------------
// Commitments accordion
// ---------------------------------------------------------------------------
// The Commitments tab shows one section at a time; the others are collapsed (and hidden, but still
// mounted). A person who wants something in a collapsed section opens it first, so before acting on an
// element inside one of them, do the same. Reading or asserting on it needs no opening.
const panelOf = (subject: JQuery<HTMLElement> | undefined) =>
  subject?.[0]?.closest?.('[data-slot="commitments-panel"]') as HTMLElement | null | undefined;

// Cypress's default scroll (align the element to the top of every scrollable parent) drags a section's
// content up under its own header, so the click lands on the header. Inside the sections, scroll only as
// far as needed, unless the test says otherwise.
const nearest = (args: unknown[]) => {
  const last = args[args.length - 1];
  return last && typeof last === "object" && !Array.isArray(last)
    ? [...args.slice(0, -1), { scrollBehavior: "nearest", ...last }]
    : [...args, { scrollBehavior: "nearest" }];
};

// Cypress types the overwritten commands per signature; they are all "subject, ...args", so one wrapper serves.
// The section is opened with a plain DOM click, not a cy command: a cy chain inside an overwrite is run again
// whenever Cypress retries the real command, which would toggle the section shut.
for (const name of ["click", "dblclick", "type", "clear"]) {
  Cypress.Commands.overwrite(
    name as never,
    ((originalFn: (...a: unknown[]) => unknown, subject: JQuery<HTMLElement>, ...args: unknown[]) => {
      const panel = panelOf(subject);
      if (!panel) return originalFn(subject, ...args);
      if (panel.dataset.state === "closed") {
        panel.ownerDocument.querySelector<HTMLElement>(`[data-cy="acc-trigger-${panel.dataset.section}"]`)?.click();
      }
      return originalFn(subject, ...nearest(args));
    }) as never,
  );
}
