// Sentry initialization for the Edge runtime (middleware, edge routes).
// Loaded from instrumentation.ts when NEXT_RUNTIME === "edge".
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: process.env.NODE_ENV !== "development",
  tracesSampleRate: 1.0,
  sendDefaultPii: false,
  debug: false,
});
