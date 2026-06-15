// Sentry initialization for the Node.js server runtime.
// Loaded from instrumentation.ts when NEXT_RUNTIME === "nodejs".
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: process.env.NODE_ENV !== "development",

  // Performance tracing. Lower this in production if event volume is a concern.
  tracesSampleRate: 1.0,

  // This app stores finance/health data — never attach request bodies,
  // cookies, or user IP to events.
  sendDefaultPii: false,

  // Set to true locally to debug the SDK setup.
  debug: false,
});
