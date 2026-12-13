#!/usr/bin/env node
// Builds the Tauri app for one platform. Wraps `tauri build` / `tauri android build`
// so every platform gets the same env handling:
//   - the env file feeds the static web export (scripts/build-tauri.mjs) AND, for the
//     keys below, the Rust build, which only sees the real process environment
//   - the updater-release overlay is applied only when a signing key is available
//
// Usage: node scripts/tauri-build.mjs --platform <mac|win|linux|android|ios>
//          [--env .env.prod] [--arch <arm|intel|universal>]   (mac only)
//          [--format <apk|aab>]                               (android only)
//          [--debug] [--force] [--dry-run] [-- <extra args for tauri>]
//
// Desktop installers can only be built on their own OS (Tauri does not cross-compile),
// so mac/ios need macOS, win needs Windows, linux needs Linux. Android builds anywhere
// that has the Android SDK/NDK. For all three desktop OSes at once use the GitHub
// workflow (.github/workflows/release-tauri.yml).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const argv = process.argv.slice(2);
const dashDash = argv.indexOf("--");
const passthrough = dashDash === -1 ? [] : argv.slice(dashDash + 1);
const own = dashDash === -1 ? argv : argv.slice(0, dashDash);
const arg = (name) => {
  const i = own.indexOf(name);
  return i === -1 ? undefined : own[i + 1];
};
const flag = (name) => own.includes(name);

const fail = (msg) => {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
};

const HOST = { darwin: "mac", win32: "win", linux: "linux" }[process.platform];
const platform = arg("--platform");
const PLATFORMS = ["mac", "win", "linux", "android", "ios"];
if (!PLATFORMS.includes(platform)) {
  fail(`--platform must be one of: ${PLATFORMS.join(", ")}`);
}

const NEEDS_HOST = { mac: "mac", ios: "mac", win: "win", linux: "linux" };
if (NEEDS_HOST[platform] && NEEDS_HOST[platform] !== HOST) {
  const os = { mac: "macOS", win: "Windows", linux: "Linux" }[NEEDS_HOST[platform]];
  fail(
    `${platform} builds need ${os} (this machine is ${HOST ?? process.platform}). ` +
      `Run this on ${os}, or push a version tag to build every OS in GitHub Actions ` +
      `(.github/workflows/release-tauri.yml).`,
  );
}

// ── env file ────────────────────────────────────────────────────────────────
const envFile = arg("--env") ?? ".env.prod";
const envPath = resolve(ROOT, envFile);
if (!existsSync(envPath)) {
  fail(`Env file ${envFile} not found. Pass --env <file> (e.g. .env.preview).`);
}

const fileVars = {};
for (const raw of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) continue;
  const eq = line.indexOf("=");
  if (eq === -1) continue;
  fileVars[line.slice(0, eq).trim()] = line
    .slice(eq + 1)
    .trim()
    .replace(/^(['"])(.*)\1$/, "$2");
}

// Only what the native build needs. Never override what the shell already set (CI).
const EXPORT_PREFIXES = ["TAURI_SIGNING_", "PULSE_", "APPLE_"];
const env = { ...process.env, PULSE_ENV_FILE: envFile };
for (const [k, v] of Object.entries(fileVars)) {
  if (EXPORT_PREFIXES.some((p) => k.startsWith(p)) && !env[k] && v) env[k] = v;
}

// The Tauri CLI reads the updater key from TAURI_SIGNING_PRIVATE_KEY (contents or
// path) and does not honour a *_PATH variable, so resolve the path to the key text.
if (!env.TAURI_SIGNING_PRIVATE_KEY && env.TAURI_SIGNING_PRIVATE_KEY_PATH) {
  const keyPath = resolve(ROOT, env.TAURI_SIGNING_PRIVATE_KEY_PATH);
  if (!existsSync(keyPath)) {
    fail(`TAURI_SIGNING_PRIVATE_KEY_PATH points to ${keyPath}, which does not exist.`);
  }
  env.TAURI_SIGNING_PRIVATE_KEY = readFileSync(keyPath, "utf8").trim();
}

// ── command ─────────────────────────────────────────────────────────────────
const debug = flag("--debug");
const hasSigningKey = Boolean(env.TAURI_SIGNING_PRIVATE_KEY || env.TAURI_SIGNING_PRIVATE_KEY_PATH);
const args = ["tauri"];

// Cache Rust compilation across builds when sccache is installed (never in CI,
// which has its own caching, and never over a wrapper the caller already set).
if (!env.RUSTC_WRAPPER && !env.CI) {
  const found = spawnSync(process.platform === "win32" ? "where" : "which", ["sccache"], {
    encoding: "utf8",
  });
  if (found.status === 0) env.RUSTC_WRAPPER = "sccache";
  else console.log("Tip: install sccache (brew install sccache) to cache Rust builds.");
}
// --force rebuilds the static web export even when its inputs are unchanged.
if (flag("--force")) env.PULSE_FORCE_EXPORT = "1";

if (platform === "android") {
  const format = arg("--format") ?? "apk";
  if (!["apk", "aab"].includes(format)) fail("--format must be apk or aab");
  // Release builds make one APK per CPU architecture (--split-per-abi) instead of
  // a fat universal APK: arm64-v8a for modern phones, armeabi-v7a for old 32-bit
  // ones. Debug builds are arm64 only to halve the Rust compile.
  const androidTargets = debug ? ["aarch64"] : ["aarch64", "armv7"];
  args.push("android", "build", `--${format}`, ...androidTargets.flatMap((t) => ["--target", t]));
  if (!debug) args.push("--split-per-abi");
  if (debug) args.push("--debug");
  if (!debug && !existsSync(resolve(ROOT, "src-tauri/gen/android/keystore.properties"))) {
    console.warn(
      "⚠ src-tauri/gen/android/keystore.properties not found: the release build will be UNSIGNED " +
        "and cannot be installed. See docs/tauri-migration.md.",
    );
  }
} else if (platform === "ios") {
  args.push("ios", "build");
  if (debug) args.push("--debug");
} else {
  args.push("build");
  if (debug) args.push("--debug");
  if (platform === "mac") {
    // Default to the machine's own target. Ask rustc rather than process.arch, which
    // reports x64 for a Node running under Rosetta on Apple Silicon.
    const rustHost = spawnSync("rustc", ["-vV"], { encoding: "utf8" }).stdout?.match(/^host: (\S+)/m)?.[1];
    const hostIsArm = rustHost ? rustHost.startsWith("aarch64") : process.arch === "arm64";
    const arch = arg("--arch") ?? (hostIsArm ? "arm" : "intel");
    const target = {
      arm: "aarch64-apple-darwin",
      intel: "x86_64-apple-darwin",
      universal: "universal-apple-darwin",
    }[arch];
    if (!target) fail("--arch must be arm, intel or universal");
    args.push("--target", target);
  }
  // The release overlay turns on updater artifacts, which require the private key.
  if (hasSigningKey) {
    args.push("--config", "src-tauri/tauri.release.conf.json");
  } else {
    console.warn(
      "⚠ No TAURI_SIGNING_PRIVATE_KEY(_PATH) found: building without updater artifacts " +
        "(installers only, no auto-update bundle).",
    );
  }
}
args.push(...passthrough);

console.log(`\nPlatform: ${platform}   env: ${envFile}${debug ? "   (debug)" : ""}`);
console.log(`> pnpm ${args.join(" ")}\n`);
if (flag("--dry-run")) process.exit(0);

const result = spawnSync("pnpm", args, {
  cwd: ROOT,
  env,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (result.status !== 0) process.exit(result.status ?? 1);

const OUT = {
  mac: "src-tauri/target/<target>/release/bundle/{dmg,macos}",
  win: "src-tauri/target/release/bundle/{nsis,msi}",
  linux: "src-tauri/target/release/bundle/{deb,rpm,appimage}",
  android: "src-tauri/gen/android/app/build/outputs/{apk,bundle}",
  ios: "src-tauri/gen/apple/build",
};
console.log(`\n✔ Done. Output: ${OUT[platform]}`);
