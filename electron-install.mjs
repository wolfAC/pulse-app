import { execSync } from "child_process";
import { readdirSync, existsSync } from "fs";
import { createInterface } from "readline";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const RELEASES_DIR = resolve(__dirname, "../electron-app-generator/releases");
const APP_ID = "com.pulse.app";
const APP_NAME = "Pulse App";
const OS = process.platform; // 'linux' | 'win32' | 'darwin'

function run(cmd) {
  console.log(`  > ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
}

function cmdExists(cmd) {
  try {
    execSync(OS === "win32" ? `where ${cmd}` : `which ${cmd}`, { stdio: "pipe" });
    return true;
  } catch (_) { return false; }
}

// ── Discover available packages in releases/ ──────────────────────────────────
let allFiles;
try {
  allFiles = readdirSync(RELEASES_DIR);
} catch (_) {
  console.error(`Releases directory not found: ${RELEASES_DIR}`);
  console.error("Run pnpm electron:prod or pnpm electron:preview first.");
  process.exit(1);
}

// Build the list of available packages, filtered to the current OS
const ALL_PACKAGES = [
  // Linux
  { fmt: "rpm",      os: "linux",  file: allFiles.find(f => f.endsWith(".rpm")),      label: "RPM     (system install via rpm — replaces /opt/Pulse App)" },
  { fmt: "deb",      os: "linux",  file: allFiles.find(f => f.endsWith(".deb")),      label: "DEB     (system install via dpkg)" },
  { fmt: "appimage", os: "linux",  file: allFiles.find(f => f.endsWith(".AppImage")), label: "AppImage (portable — installs to ~/Applications)" },
  // Windows
  { fmt: "nsis",     os: "win32",  file: allFiles.find(f => f.endsWith(".exe") && f.includes("Setup")), label: "Setup.exe (NSIS installer)" },
  { fmt: "msi",      os: "win32",  file: allFiles.find(f => f.endsWith(".msi")),      label: "MSI     (Windows Installer)" },
  { fmt: "portable", os: "win32",  file: allFiles.find(f => f.endsWith(".exe") && !f.includes("Setup")), label: "Portable (no install needed)" },
  // macOS
  { fmt: "dmg",      os: "darwin", file: allFiles.find(f => f.endsWith(".dmg")),      label: "DMG     (drag to Applications)" },
  { fmt: "pkg",      os: "darwin", file: allFiles.find(f => f.endsWith(".pkg")),      label: "PKG     (system installer)" },
  { fmt: "zip",      os: "darwin", file: allFiles.find(f => f.endsWith("-mac.zip") || (f.endsWith(".zip") && !f.includes("win"))), label: "ZIP     (portable app bundle)" },
];

const available = ALL_PACKAGES.filter(o => o.os === OS && o.file);

if (!available.length) {
  const osLabel = OS === "win32" ? "Windows" : OS === "darwin" ? "macOS" : "Linux";
  console.error(`No ${osLabel} packages found in releases/.`);
  console.error("Run pnpm electron:prod or pnpm electron:preview first.");
  process.exit(1);
}

// ── Ask which format to install ───────────────────────────────────────────────
console.log("\nSelect package to install:");
available.forEach((o, i) => console.log(`  ${i + 1}) ${o.label}`));

const rl = createInterface({ input: process.stdin, output: process.stdout });
const choice = await new Promise((resolve) => {
  rl.question("> ", (answer) => {
    rl.close();
    const idx = parseInt(answer.trim(), 10) - 1;
    resolve(available[idx] ?? available[0]);
  });
});

const installer = resolve(RELEASES_DIR, choice.file);
console.log(`\nInstaller: ${choice.file}`);
console.log(`Format:    ${choice.fmt}`);

// ── Install ───────────────────────────────────────────────────────────────────
console.log("\nInstalling...");

if (OS === "linux") {
  // Remove any existing system installation first.
  // Only query the package manager native to this OS — e.g. on Fedora (RPM-based),
  // attempting dpkg removal always fails due to SELinux postrm script restrictions.
  console.log("Removing existing system installation...");
  const isRpmNative = existsSync("/etc/redhat-release") || existsSync("/etc/rpm");
  const isDebNative = existsSync("/etc/debian_version");
  const nativeFmts = isRpmNative ? ["rpm"] : isDebNative ? ["deb"] : ["rpm", "deb"];

  let foundAny = false;
  for (const sysFmt of nativeFmts) {
    const isInstalled = (() => {
      try {
        if (sysFmt === "rpm") { execSync(`rpm -q ${APP_ID}`, { stdio: "pipe" }); return true; }
        if (sysFmt === "deb") { execSync(`dpkg -s ${APP_ID}`, { stdio: "pipe" }); return true; }
      } catch (_) {}
      return false;
    })();
    if (!isInstalled) continue;
    foundAny = true;
    if (sysFmt === "rpm") {
      try { run(`sudo rpm -e ${APP_ID}`); console.log(`  Removed rpm package.`); }
      catch (_) { console.log(`  Failed to remove rpm package — continuing.`); }
    } else {
      try { run(`sudo dpkg -r ${APP_ID}`); console.log(`  Removed deb package.`); }
      catch (_) {
        console.log(`  Normal dpkg -r failed — retrying with --purge --force-all...`);
        try { run(`sudo dpkg --purge --force-all ${APP_ID}`); console.log(`  Force-purged deb package.`); }
        catch (e2) { console.log(`  Force-purge also failed — continuing.\n  ${e2.message}`); }
      }
    }
  }
  if (!foundAny) console.log("  No system package found — skipping.");

  // Remove old AppImage if present
  const appImagePath = resolve(process.env.HOME, "Applications", `${APP_NAME}.AppImage`);
  try { execSync(`rm -f "${appImagePath}"`, { stdio: "pipe" }); } catch (_) {}

  if (choice.fmt === "rpm") {
    run(`sudo rpm -i "${installer}"`);
  } else if (choice.fmt === "deb") {
    run(`sudo dpkg -i "${installer}"`);
  } else {
    const appsDir = resolve(process.env.HOME, "Applications");
    const dest = resolve(appsDir, `${APP_NAME}.AppImage`);
    run(`mkdir -p "${appsDir}"`);
    run(`cp "${installer}" "${dest}"`);
    run(`chmod +x "${dest}"`);
    console.log(`  Installed to: ${dest}`);
  }

} else if (OS === "win32") {
  if (choice.fmt === "msi") {
    run(`msiexec /i "${installer}" /qb`);
  } else {
    // NSIS or portable — just launch the exe
    run(`"${installer}"`);
  }
  console.log("  Installer launched.");

} else if (OS === "darwin") {
  if (choice.fmt === "pkg") {
    run(`sudo installer -pkg "${installer}" -target /`);
  } else if (choice.fmt === "dmg") {
    // Mount DMG, copy .app to /Applications, then unmount
    const mountPoint = `/Volumes/${APP_NAME}`;
    try {
      run(`hdiutil attach "${installer}" -nobrowse -quiet`);
      run(`cp -r "${mountPoint}/${APP_NAME}.app" /Applications/`);
      console.log(`  Installed to: /Applications/${APP_NAME}.app`);
    } finally {
      try { execSync(`hdiutil detach "${mountPoint}" -quiet`, { stdio: "pipe" }); } catch (_) {}
    }
  } else {
    // zip — extract to Applications
    const appsDir = resolve(process.env.HOME, "Applications");
    run(`mkdir -p "${appsDir}"`);
    run(`unzip -o "${installer}" -d "${appsDir}"`);
    console.log(`  Extracted to: ${appsDir}`);
  }
}

console.log("\nDone.");
