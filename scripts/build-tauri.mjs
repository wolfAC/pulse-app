// Builds the static export consumed by the Tauri shell (frontendDist: ../out-tauri).
//
// Unlike the old Electron script this never edits the working tree. It copies the
// sources that a static export needs into .tauri-build/, leaving out everything
// that is server-only (API routes, edge OG image, proxy, instrumentation), builds
// there with NEXT_PUBLIC_TARGET=tauri, and moves the result to out-tauri/.
//
// Usage: node scripts/build-tauri.mjs [--env .env.prod] [--api-url https://...]
// The env file can also come from PULSE_ENV_FILE (used by `pnpm tauri build` and CI,
// where the script runs as beforeBuildCommand and cannot take arguments).

import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import {
  cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const STAGE = resolve(ROOT, ".tauri-build");
const OUT = resolve(ROOT, "out-tauri");

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
};

// ── env: only NEXT_PUBLIC_* vars are inlined, and known secrets are dropped ───
// A static bundle is public. VERCEL_AUTOMATION_BYPASS_SECRET and the desktop
// Google client secret must never be inlined (see docs/tauri-migration.md).
const NEVER_SHIP = new Set([
  "NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP",
  "NEXT_PUBLIC_VERCEL_ENV",
]);

function loadEnvFile(path) {
  const vars = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    if (!key.startsWith("NEXT_PUBLIC_") || NEVER_SHIP.has(key)) continue;
    vars[key] = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
  }
  return vars;
}

// Staging has no env files of its own, so values must be passed in explicitly.
// Order: --env, PULSE_ENV_FILE, then .env.local (what `next build` reads locally).
const envFile =
  arg("--env") ?? process.env.PULSE_ENV_FILE ?? (existsSync(resolve(ROOT, ".env.local")) ? ".env.local" : undefined);
const fileVars = envFile ? loadEnvFile(resolve(ROOT, envFile)) : {};
if (envFile) console.log(`Using env file: ${envFile}`);

// Without Firebase config the app boots into its error screen (auth/invalid-api-key),
// so refuse to build rather than ship that.
const REQUIRED = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
];
const missing = REQUIRED.filter((k) => !(fileVars[k] ?? process.env[k]));
if (missing.length) {
  console.error(
    `Missing ${missing.join(", ")}. Pass --env <file> or set PULSE_ENV_FILE (e.g. .env.prod).`,
  );
  process.exit(1);
}
const apiUrl =
  arg("--api-url") ?? fileVars.NEXT_PUBLIC_APP_URL ?? "https://pulse-app-bice.vercel.app";

// ── skip the export when nothing it depends on changed ────────────────────────
// The hash covers the sources, config, lockfile and the NEXT_PUBLIC_* values and
// API base that get inlined. Set PULSE_FORCE_EXPORT=1 (or pass --force to
// scripts/tauri-build.mjs) to rebuild anyway.
function hashInputs() {
  const hash = createHash("sha1");
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = resolve(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) hash.update(full).update(readFileSync(full));
    }
  };
  for (const entry of ["app", "src", "public"]) walk(resolve(ROOT, entry));
  for (const file of [
    "next.config.ts", "tsconfig.json", "postcss.config.mjs", "package.json",
    "pnpm-lock.yaml", "instrumentation-client.ts",
  ]) {
    if (existsSync(resolve(ROOT, file))) hash.update(file).update(readFileSync(resolve(ROOT, file)));
  }
  hash.update(JSON.stringify(fileVars)).update(apiUrl);
  return hash.digest("hex");
}
const HASH_FILE = resolve(ROOT, "node_modules/.cache/pulse-tauri-export.hash");
const inputsHash = hashInputs();
if (
  !process.env.PULSE_FORCE_EXPORT &&
  existsSync(resolve(OUT, "index.html")) &&
  existsSync(HASH_FILE) &&
  readFileSync(HASH_FILE, "utf8") === inputsHash
) {
  console.log("Static export is up to date (inputs unchanged), skipping. Use --force to rebuild.");
  process.exit(0);
}

// ── stage sources ─────────────────────────────────────────────────────────────
console.log("Staging sources in .tauri-build/ ...");
rmSync(STAGE, { recursive: true, force: true });
mkdirSync(STAGE, { recursive: true });

const SKIP = [
  resolve(ROOT, "app/api"),
  resolve(ROOT, "app/opengraph-image.tsx"),
  resolve(ROOT, "app/sw.ts"),
  resolve(ROOT, "public/sw.js"),
  resolve(ROOT, "public/sw.js.map"),
];
// `@modal` slots hold intercepting routes, which static export does not support.
// Keep each slot with only its default.tsx (so layouts still type-check) and drop
// the intercepting routes; the full-page add/edit routes render the same dialogs.
const inModalRoute = (src) =>
  /[/\\]@modal[/\\]/.test(src) && !/[/\\]@modal[/\\]default\.tsx$/.test(src);
const skip = (src) =>
  SKIP.includes(src) ||
  inModalRoute(src) ||
  /[/\\]swe-worker-[^/\\]*\.js(\.map)?$/.test(src);

for (const entry of ["app", "src", "public"]) {
  cpSync(resolve(ROOT, entry), resolve(STAGE, entry), {
    recursive: true,
    filter: (src) => !skip(src),
  });
}
for (const file of [
  "next.config.ts", "tsconfig.json", "postcss.config.mjs", "package.json",
  "instrumentation-client.ts", "next-env.d.ts",
]) {
  if (existsSync(resolve(ROOT, file))) cpSync(resolve(ROOT, file), resolve(STAGE, file));
}
symlinkSync(resolve(ROOT, "node_modules"), resolve(STAGE, "node_modules"), "dir");

// ── build ─────────────────────────────────────────────────────────────────────
console.log(`Building static export (API base: ${apiUrl}) ...`);
// Never inherit a secret that happens to be exported in the shell.
const inherited = { ...process.env };
for (const key of NEVER_SHIP) delete inherited[key];

execSync("pnpm exec next build --webpack", {
  cwd: STAGE,
  stdio: "inherit",
  env: {
    ...inherited,
    ...fileVars,
    NEXT_PUBLIC_APP_URL: apiUrl,
    NEXT_PUBLIC_TARGET: "tauri",
  },
});

rmSync(OUT, { recursive: true, force: true });
cpSync(resolve(STAGE, "out"), OUT, { recursive: true });
rmSync(STAGE, { recursive: true, force: true });
mkdirSync(dirname(HASH_FILE), { recursive: true });
writeFileSync(HASH_FILE, inputsHash);
console.log(`\nDone. Static export: ${OUT}`);
