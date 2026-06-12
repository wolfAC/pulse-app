import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: false,
  },
  turbopack: {},
  allowedDevOrigins: ["192.168.0.127", "10.206.127.250"],
};

export default withSentryConfig(nextConfig, {
  // Source map upload target. Set these in the build environment
  // (Vercel + local .env.local); SENTRY_AUTH_TOKEN must stay secret.
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Only print upload logs in CI builds.
  silent: !process.env.CI,

  // Route browser events through this same-origin path so ad-blockers and
  // privacy extensions don't drop client-side error reports.
  tunnelRoute: "/monitoring",

  // Upload source maps for the whole client bundle, then strip them from the
  // deployed assets so they aren't publicly served.
  widenClientFileUpload: true,
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
});
