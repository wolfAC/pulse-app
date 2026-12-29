// ***********************************************************
// This example support/e2e.ts is processed and
// loaded automatically before your test files.
//
// This is a great place to put global configuration and
// behavior that modifies Cypress.
//
// You can change the location of this file or turn off
// automatically serving support files with the
// 'supportFile' configuration option.
//
// You can read more here:
// https://on.cypress.io/configuration
// ***********************************************************

// Import commands.js using ES2015 syntax:
import './commands'
import { deviceTheme } from './constants'

// The app starts in the device's own light or dark, so the computer's setting must not decide how a test ends.
beforeEach(() => {
  deviceTheme('light')
})

// Ignore ResizeObserver loop errors — harmless browser warnings that Cypress treats as failures
Cypress.on('uncaught:exception', (err) => {
  if (err.message.includes('ResizeObserver loop')) {
    return false;
  }
});

// ---------------------------------------------------------------------------
// Vercel Deployment Protection bypass (CI only)
// ---------------------------------------------------------------------------
// A protected Vercel preview returns 401 for every request. When a bypass
// secret is supplied via `--env vercelBypass=<secret>`, prime the bypass cookie
// before each test: `x-vercel-set-bypass-cookie` makes Vercel return a cookie
// that the browser then sends on all subsequent visits, reloads, and app XHRs.
// Runs after Cypress clears cookies (testIsolation) and before each spec's own
// hooks. Unset locally → no-op.
// NOTE: `allowCypressEnv: false` here, so read via `cy.env()`, not `Cypress.env()`.
beforeEach(() => {
  cy.env(['vercelBypass']).then((env) => {
    const bypass = env.vercelBypass as string | undefined;
    if (!bypass) return;
    cy.request({
      url: '/',
      headers: {
        'x-vercel-protection-bypass': bypass,
        'x-vercel-set-bypass-cookie': 'true',
      },
    });
  });
});
