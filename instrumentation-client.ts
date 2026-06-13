// Sentry initialization for the browser. Next.js loads this on the client
// (replaces the legacy sentry.client.config.ts in Next.js 15.3+).
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: process.env.NODE_ENV !== "development",

  tracesSampleRate: 1.0,

  // Session Replay is intentionally NOT enabled: this app renders finance and
  // health data, which replay would record. Add it only with strict masking.
  sendDefaultPii: false,

  debug: false,
});

// Instruments App Router navigations so client-side transitions are traced.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
