import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import withSerwistInit from "@serwist/next";

// `NEXT_PUBLIC_TARGET=tauri` builds a static export for the Tauri shell
// (see scripts/build-tauri.mjs). Web/Vercel builds leave it unset.
const isTauri = process.env.NEXT_PUBLIC_TARGET === "tauri";

const nextConfig: NextConfig = {
  ...(isTauri ? { output: "export" as const, trailingSlash: false } : {}),
  images: {
    unoptimized: isTauri,
  },
  turbopack: {},
  // The on-device voice (kokoro-js) drags in the Node-only onnxruntime-node, whose native .node binaries
  // webpack can't parse. A static export never runs it (the browser build uses onnxruntime-web), so leave it out.
  ...(isTauri
    ? {
        webpack: (config: { resolve: { alias?: Record<string, unknown> } }) => {
          config.resolve.alias = { ...config.resolve.alias, "onnxruntime-node$": false, sharp$: false };
          return config;
        },
      }
    : {}),
  allowedDevOrigins: ["192.168.0.127", "10.206.127.250"],
};

// Generates public/sw.js from app/sw.ts at build time with a precache manifest
// of all build assets. Disabled in dev. Requires a webpack build (next build
// --webpack) — Serwist does not support Turbopack yet.
const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  cacheOnNavigation: true,
  reloadOnOnline: true,
  // Everything in public/ except public/ocr (about 10 MB of text-recognition files that only the bill
  // scanner needs; they are fetched when it first opens, not downloaded for everyone at install).
  globPublicPatterns: ["brand/**/*", "icons/**/*", "parsers/**/*", "manifest.json"],
  disable: process.env.NODE_ENV === "development",
});

// Static Tauri export: no service worker, no Sentry build plugin (source maps
// are uploaded by the Vercel build only).
export default isTauri ? nextConfig : withSentryConfig(withSerwist(nextConfig), {
  // Source map upload target. Set these in the build environment
  // (Vercel + local .env.local); SENTRY_AUTH_TOKEN must stay secret.
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Only print upload logs in CI builds.
  silent: !process.env.CI,

  // Upload source maps for the whole client bundle, then strip them from the
  // deployed assets so they aren't publicly served.
  widenClientFileUpload: true,
  // Without an auth token there is nothing to upload to, and the plugin crashes
  // the build ("reading 'length'"), so skip the whole step in that case.
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
    deleteSourcemapsAfterUpload: true,
  },
});
