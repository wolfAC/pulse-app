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
const vercelBypass = Cypress.env("vercelBypass") as string | undefined;
if (vercelBypass) {
  const bypassHeaders = {
    "x-vercel-protection-bypass": vercelBypass,
    "x-vercel-set-bypass-cookie": "true",
  };
  Cypress.Commands.overwrite("visit", (originalFn, url, options) => {
    if (typeof url === "object" && url !== null) {
      return originalFn({ ...url, headers: { ...url.headers, ...bypassHeaders } });
    }
    return originalFn(url, { ...options, headers: { ...options?.headers, ...bypassHeaders } });
  });
}