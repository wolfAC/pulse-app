import { execSync } from "child_process";
import { readFileSync, writeFileSync, copyFileSync, unlinkSync, existsSync } from "fs";
import { globSync } from "fs";
import { createInterface } from "readline";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ── 0a. Ask which platform to build for ───────────────────────────────────────
const PLATFORM_TARGETS = {
  linux: ["AppImage", "rpm", "deb"],
  win:   ["nsis", "msi", "portable"],
  mac:   ["dmg", "pkg", "zip"],
};
const PLATFORM_LABELS = { linux: "Linux", win: "Windows", mac: "macOS" };
const ALL_PLATFORMS = ["linux", "win", "mac"];

async function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((res) => { rl.question(question, (a) => { rl.close(); res(a.trim()); }); });
}

async function selectPlatform() {
  console.log("\nSelect target platform:");
  ALL_PLATFORMS.forEach((p, i) => console.log(`  ${i + 1}) ${PLATFORM_LABELS[p]}`));
  const answer = await ask("> ");
  const idx = parseInt(answer, 10) - 1;
  return ALL_PLATFORMS[idx] ?? "linux";
}

async function selectTargets(platform) {
  const opts = PLATFORM_TARGETS[platform];
  console.log(`\nSelect build targets for ${PLATFORM_LABELS[platform]} (space-separated numbers, or Enter for all):`);
  opts.forEach((t, i) => console.log(`  ${i + 1}) ${t}`));
  const answer = await ask("> ");
  if (!answer) return [...opts];
  const selected = answer.split(/\s+/)
    .map(n => opts[parseInt(n, 10) - 1])
    .filter(Boolean);
  return selected.length ? selected : [...opts];
}

// --platform flag skips the interactive prompt (used by package.json scripts)
const platformArgIdx = process.argv.indexOf("--platform");
const platform = platformArgIdx !== -1
  ? process.argv[platformArgIdx + 1]
  : await selectPlatform();

if (!PLATFORM_TARGETS[platform]) {
  console.error(`Unknown platform: "${platform}". Valid: linux, win, mac`);
  process.exit(1);
}

// --targets flag (comma-separated) skips the target selection prompt
const targetsArgIdx = process.argv.indexOf("--targets");
const selectedTargets = targetsArgIdx !== -1
  ? process.argv[targetsArgIdx + 1].split(",").map(t => t.trim()).filter(Boolean)
  : await selectTargets(platform);

console.log(`\nPlatform: ${PLATFORM_LABELS[platform]}`);
console.log(`Targets:  ${selectedTargets.join(", ")}\n`);

// Allow loading a .env file: node build-pulse-electron.mjs --env .env.prod
const envFileArg = process.argv.indexOf("--env");
const envFileVars = {};
if (envFileArg !== -1) {
  const envFilePath = resolve(__dirname, process.argv[envFileArg + 1]);
  const envContent = readFileSync(envFilePath, "utf8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    envFileVars[key] = val;
  }
}

// Allow overriding the API base URL: node build-pulse-electron.mjs --api-url https://...
// Falls back to NEXT_PUBLIC_APP_URL from --env file, then production default.
const apiUrlArg = process.argv.indexOf("--api-url");
const API_URL = apiUrlArg !== -1
  ? process.argv[apiUrlArg + 1]
  : (envFileVars.NEXT_PUBLIC_APP_URL ?? "https://pulse-app-bice.vercel.app");

const PULSE_APP = resolve(__dirname);
const ELECTRON_GEN = resolve(__dirname, "../electron-app-generator");
const NEXT_CONFIG = resolve(PULSE_APP, "next.config.ts");
const NEXT_CONFIG_BAK = resolve(PULSE_APP, "next.config.ts.bak");
const ELECTRON_CONFIG = resolve(ELECTRON_GEN, "electronify/config.json");
const FORCE_STATIC_HEADER = `export const dynamic = "force-static";\n`;

function run(cmd, cwd, extraEnv = {}) {
  execSync(cmd, { cwd, stdio: "inherit", env: { ...process.env, ...extraEnv } });
}

// ── 1. Patch next.config.ts for static export ──────────────────────────────
console.log("Patching next.config.ts...");
// If a stale backup exists from a previous killed run, restore from it first
// so we don't snapshot an already-patched config as the backup.
if (existsSync(NEXT_CONFIG_BAK)) {
  console.warn("Found stale backup from a previous interrupted run — restoring it first.");
  copyFileSync(NEXT_CONFIG_BAK, NEXT_CONFIG);
  unlinkSync(NEXT_CONFIG_BAK);
}
copyFileSync(NEXT_CONFIG, NEXT_CONFIG_BAK);
writeFileSync(
  NEXT_CONFIG,
  readFileSync(NEXT_CONFIG, "utf8")
    .replace(
      "const nextConfig: NextConfig = {",
      "const nextConfig: NextConfig = {\n  output: 'export',"
    )
    .replace("unoptimized: false", "unoptimized: true")
    .replace(
      "disable: process.env.NODE_ENV === \"development\"",
      "disable: true"
    )
);

// ── 2. Patch server-only routes: API routes + dynamic image generators ──────
console.log("Patching API routes and image generators...");
const modifiedFiles = new Map(); // abs → original content
const createdFiles = []; // abs paths to delete on restore

const apiRoutes = globSync("app/api/**/route.ts", { cwd: PULSE_APP });
for (const rel of apiRoutes) {
  const abs = resolve(PULSE_APP, rel);
  const original = readFileSync(abs, "utf8");
  modifiedFiles.set(abs, original);
  if (!original.startsWith(FORCE_STATIC_HEADER)) {
    writeFileSync(abs, FORCE_STATIC_HEADER + original);
  }
}

const imageGenRoutes = globSync("app/{icon,apple-icon,opengraph-image}.tsx", {
  cwd: PULSE_APP,
});
for (const rel of imageGenRoutes) {
  const abs = resolve(PULSE_APP, rel);
  const original = readFileSync(abs, "utf8");
  modifiedFiles.set(abs, original);
  writeFileSync(
    abs,
    original
      .replace(/export const runtime\s*=\s*["']edge["'];?\n?/g, "")
      .replace(
        /export const dynamic\s*=\s*["']force-dynamic["'];?/g,
        `export const dynamic = "force-static";`
      )
  );
}

// ── 3. Handle dynamic pages and intercepted routes ──────────────────────────
console.log("Patching dynamic pages and removing intercepted routes...");

const allAppPageRels = globSync("app/**/page.tsx", { cwd: PULSE_APP });
const isIntercepted = (p) => /\/\(\./.test(p);
const interceptedPageRels = allAppPageRels.filter(isIntercepted);
const dynamicPageRels = allAppPageRels.filter(
  (p) => p.includes("[") && !isIntercepted(p)
);

for (const rel of interceptedPageRels) {
  const abs = resolve(PULSE_APP, rel);
  modifiedFiles.set(abs, readFileSync(abs, "utf8"));
  unlinkSync(abs);
}

for (const rel of dynamicPageRels) {
  const abs = resolve(PULSE_APP, rel);
  const clientAbs = resolve(PULSE_APP, rel.replace("page.tsx", "_page_client.tsx"));
  const original = readFileSync(abs, "utf8");

  writeFileSync(clientAbs, original);
  createdFiles.push(clientAbs);

  const paramNames = [...rel.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
  const placeholder = JSON.stringify(
    Object.fromEntries(paramNames.map((n) => [n, "_placeholder_"]))
  );
  modifiedFiles.set(abs, original);
  writeFileSync(
    abs,
    `import ClientPage from './_page_client';\nexport function generateStaticParams() { return [${placeholder}]; }\nexport default function Page() { return <ClientPage />; }\n`
  );
}

console.log(
  `  ${apiRoutes.length} API routes, ${imageGenRoutes.length} image generators, ` +
  `${dynamicPageRels.length} dynamic pages, ${interceptedPageRels.length} intercepted routes removed`
);

let originalElectronCfg = null;
let cleaned = false;

function restoreAll() {
  if (cleaned) return;
  cleaned = true;
  console.log("Restoring...");
  if (existsSync(NEXT_CONFIG_BAK)) {
    copyFileSync(NEXT_CONFIG_BAK, NEXT_CONFIG);
    unlinkSync(NEXT_CONFIG_BAK);
  }
  for (const [abs, original] of modifiedFiles) {
    writeFileSync(abs, original);
  }
  for (const abs of createdFiles) {
    if (existsSync(abs)) unlinkSync(abs);
  }
  if (originalElectronCfg !== null) {
    writeFileSync(ELECTRON_CONFIG, originalElectronCfg);
  }
}

process.on("SIGTERM", () => { restoreAll(); process.exit(1); });
process.on("SIGINT",  () => { restoreAll(); process.exit(1); });

try {
  // ── 4. Clean previous release and Next.js cache ───────────────────────────
  console.log("Cleaning previous release...");
  run("rm -rf releases", ELECTRON_GEN);
  console.log("Clearing Next.js build cache...");
  run("rm -rf .next", PULSE_APP);

  // ── 5. Build (static export → out/) ──────────────────────────────────────
  console.log("Building pulse-app...");
  console.log(`API base URL: ${API_URL}`);
  const buildEnv = {
    ...process.env,
    ...envFileVars,
    NEXT_PUBLIC_APP_URL: API_URL,
  };
  execSync("pnpm build", { cwd: PULSE_APP, stdio: "inherit", env: buildEnv });

  // ── 6. Update electronify/config.json ────────────────────────────────────
  console.log("Updating config.json...");
  originalElectronCfg = readFileSync(ELECTRON_CONFIG, "utf8");
  const cfg = JSON.parse(originalElectronCfg);
  cfg.buildFolder = "../pulse-app/out";
  cfg[platform] = { ...cfg[platform], targets: selectedTargets };
  cfg.apiUrl = API_URL;
  cfg.vercelBypassSecret = envFileVars.VERCEL_AUTOMATION_BYPASS_SECRET ?? "";
  writeFileSync(ELECTRON_CONFIG, JSON.stringify(cfg, null, 2));

  // ── 7. Run electronify build ──────────────────────────────────────────────
  console.log("Running electronify build...");
  run("node dist/cli/index.js build", ELECTRON_GEN, {
    ELECTRON_PLATFORM: platform,
  });

  console.log(`\nDone. Output: ${ELECTRON_GEN}/releases/`);
} finally {
  restoreAll();
}
