import { execSync } from "child_process";
import { readFileSync, writeFileSync, copyFileSync, unlinkSync, existsSync } from "fs";
import { globSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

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
// Intercepted routes (path contains "/(.)") are unsupported by static export:
// Next.js adds rewrites to the routes manifest for them and then refuses to
// export (see export/index.js E626). We delete them so no rewrites are emitted;
// the @modal slot falls back to each feature's default.tsx (renders null).
//
// Regular dynamic pages (contain "[" but no interception pattern) are "use
// client" so they can't export generateStaticParams. Strategy:
//   a) move page.tsx → _page_client.tsx
//   b) create a thin server-component proxy page.tsx that imports _page_client
//      and exports generateStaticParams with a non-empty placeholder.
//      (empty array counts as missing in Next.js E87 check)
console.log("Patching dynamic pages and removing intercepted routes...");

const allAppPageRels = globSync("app/**/page.tsx", { cwd: PULSE_APP });
const isIntercepted = (p) => /\/\(\./.test(p);
const interceptedPageRels = allAppPageRels.filter(isIntercepted);
const dynamicPageRels = allAppPageRels.filter(
  (p) => p.includes("[") && !isIntercepted(p)
);

// Delete intercepted route pages — tracked in modifiedFiles so restoreAll()
// recreates them (writeFileSync with the saved original content).
for (const rel of interceptedPageRels) {
  const abs = resolve(PULSE_APP, rel);
  modifiedFiles.set(abs, readFileSync(abs, "utf8"));
  unlinkSync(abs);
}

// Replace regular dynamic page.tsx with server-component proxies.
for (const rel of dynamicPageRels) {
  const abs = resolve(PULSE_APP, rel);
  const clientAbs = resolve(PULSE_APP, rel.replace("page.tsx", "_page_client.tsx"));
  const original = readFileSync(abs, "utf8");

  writeFileSync(clientAbs, original);
  createdFiles.push(clientAbs);

  // generateStaticParams must return at least one entry — Next.js checks
  // prerenderedRoutes.length > 0 (build/index.js E87). Real IDs are always
  // resolved client-side via useParams(), so the placeholder is never shown.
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
  run("rm -rf dist_electron", ELECTRON_GEN);
  console.log("Clearing Next.js build cache...");
  run("rm -rf .next", PULSE_APP);

  // ── 5. Build (static export → out/) ──────────────────────────────────────
  console.log("Building pulse-app...");
  // Force the production API URL so the Electron bundle always talks to the
  // Vercel production deployment (which has Firebase Admin correctly configured).
  const buildEnv = {
    ...process.env,
    NEXT_PUBLIC_APP_URL: "https://pulse-app-bice.vercel.app",
  };
  execSync("pnpm build", { cwd: PULSE_APP, stdio: "inherit", env: buildEnv });

  // ── 6. Update electronify/config.json to point at out/ ───────────────────
  console.log("Updating config.json...");
  originalElectronCfg = readFileSync(ELECTRON_CONFIG, "utf8");
  const cfg = JSON.parse(originalElectronCfg);
  cfg.buildFolder = "../pulse-app/out";
  writeFileSync(ELECTRON_CONFIG, JSON.stringify(cfg, null, 2));

  // ── 7. Run electronify build (force pnpm for any internal npm calls) ──────
  console.log("Running electronify build...");
  const pnpmPath = execSync("which pnpm", { encoding: "utf8" }).trim();
  run("node dist/cli/index.js build", ELECTRON_GEN, {
    npm_execpath: pnpmPath,
    npm_config_user_agent: "pnpm",
  });

  console.log(`\nDone. Output: ${ELECTRON_GEN}/dist_electron/`);
} finally {
  restoreAll();
}
