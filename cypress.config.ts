import { defineConfig } from "cypress";

export default defineConfig({
  allowCypressEnv: false,

  e2e: {
    baseUrl: "http://localhost:3000",
    setupNodeEvents(_on, config) {
      // Surface the Vercel preview bypass secret to specs via `cy.env()`,
      // sourced from the CI process env. `allowCypressEnv: false` disables the
      // CYPRESS_* OS-var channel, so inject it into `config.env` explicitly.
      if (process.env.VERCEL_BYPASS) {
        config.env.vercelBypass = process.env.VERCEL_BYPASS;
      }
      return config;
    },
  },
});
