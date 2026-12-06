import { execSync } from "child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, copyFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const PULSE_APP    = resolve(__dirname);
const ANDROID_GEN  = resolve(__dirname, "../android-app-generator");
const CONFIG_DIR   = resolve(__dirname, "android-config");
const OUTPUT_DIR   = resolve(ANDROID_GEN, "output/pulse-app");
const ICON_SRC     = resolve(__dirname, "../electron-app-generator/electronify/assets/icon.png");
const TWA_CLI      = resolve(ANDROID_GEN, "bin/twa-generator.js");

// ── Parse .env.local ─────────────────────────────────────────────────────────
function parseEnv(filePath) {
  if (!existsSync(filePath)) return {};
  const env = {};
  for (const line of readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
  }
  return env;
}

const env = parseEnv(resolve(PULSE_APP, ".env.local"));

const APP_URL = env.NEXT_PUBLIC_APP_URL;

// ── CLI flags ─────────────────────────────────────────────────────────────────
// Usage: node build-pulse-android.mjs [--url https://...] [--java-home /path] [--release] [--aab]
const argv    = process.argv.slice(2);
const release = argv.includes("--release");
const aab     = argv.includes("--aab");

// AGP 8.7.0 supports Java 11–21 only. If system Java is newer, pass --java-home.
const javaHomeIdx = argv.indexOf("--java-home");
const javaHome    = javaHomeIdx >= 0 ? argv[javaHomeIdx + 1] : process.env.JAVA_HOME;

// --url takes precedence; falls back to NEXT_PUBLIC_APP_URL if it's already HTTPS
const urlIdx = argv.indexOf("--url");
const cliUrl = urlIdx >= 0 ? argv[urlIdx + 1] : null;
const APP_URL_FINAL = cliUrl ?? (APP_URL?.startsWith("https://") ? APP_URL : null);
if (!APP_URL_FINAL) {
  throw new Error(
    "TWA websiteUrl must be an HTTPS URL.\n" +
    "Pass it explicitly:  node build-pulse-android.mjs --url https://your-app.vercel.app\n" +
    "Or set NEXT_PUBLIC_APP_URL=https://... in .env.local"
  );
}

function run(cmd, cwd, extraEnv = {}) {
  execSync(cmd, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, ...(javaHome ? { JAVA_HOME: javaHome } : {}), ...extraEnv },
  });
}

// ── Cleanup ───────────────────────────────────────────────────────────────────
let cleaned = false;
function cleanup() {
  if (cleaned) return;
  cleaned = true;
  console.log("Cleaning up config dir...");
  if (existsSync(CONFIG_DIR)) rmSync(CONFIG_DIR, { recursive: true, force: true });
}
process.on("SIGTERM", () => { cleanup(); process.exit(1); });
process.on("SIGINT",  () => { cleanup(); process.exit(1); });

mkdirSync(CONFIG_DIR, { recursive: true });

try {
  // ── 1. Write app.json ─────────────────────────────────────────────────────
  console.log(`Writing app.json (websiteUrl: ${APP_URL_FINAL})...`);
  const config = {
    appName: "Pulse",
    packageName: "dev.wolf.pulse.app",
    websiteUrl: APP_URL_FINAL,
    version: { code: 1, name: "1.0.0" },
    theme: {
      primary:      "#3b82f6",
      primaryDark:  "#2563eb",
      accent:       "#3b82f6",
      background:   "#ffffff",
    },
    features: {
      notifications: true,
      fileUpload: true,
    },
    firebase: {
      enabled:           !!(env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
      projectId:         env.NEXT_PUBLIC_FIREBASE_PROJECT_ID         || "",
      appId:             env.NEXT_PUBLIC_FIREBASE_APP_ID             || "",
      apiKey:            env.NEXT_PUBLIC_FIREBASE_API_KEY            || "",
      messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
      storageBucket:     env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET     || "",
    },
    assets: { icon: "./icon.png" },
    splash: { backgroundColor: "#3b82f6", iconSize: "medium" },
    orientation: "portrait",
  };
  writeFileSync(resolve(CONFIG_DIR, "app.json"), JSON.stringify(config, null, 2));

  // ── 2. Copy icon ──────────────────────────────────────────────────────────
  console.log("Copying icon...");
  copyFileSync(ICON_SRC, resolve(CONFIG_DIR, "icon.png"));

  // ── 3. Generate Android project ───────────────────────────────────────────
  console.log("Generating Android project...");
  run(`node "${TWA_CLI}" create "${CONFIG_DIR}" --output "${OUTPUT_DIR}"`, ANDROID_GEN);

  // ── 4. Build APK / AAB ────────────────────────────────────────────────────
  const variant = release ? "release" : "debug";
  const format  = aab ? "AAB" : "APK";
  console.log(`\nBuilding ${format} (${variant})...`);
  const buildFlags = [release ? "--release" : "", aab ? "--aab" : "--apk"].filter(Boolean).join(" ");
  run(`node "${TWA_CLI}" build "${OUTPUT_DIR}" ${buildFlags}`, ANDROID_GEN);

  const artifactDir = aab
    ? `${OUTPUT_DIR}/app/build/outputs/bundle/${variant}`
    : `${OUTPUT_DIR}/app/build/outputs/apk/${variant}`;
  console.log(`\nDone. Output: ${artifactDir}`);
  console.log(
    "\nNext step: host /.well-known/assetlinks.json on your Vercel domain with the APK's SHA-256 fingerprint."
  );
} finally {
  cleanup();
}
