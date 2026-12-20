#!/usr/bin/env node
/**
 * Finds Tailwind classes that have a shorter canonical spelling (the editor's
 * "suggestCanonicalClasses" hint, e.g. `break-words` -> `wrap-break-word`,
 * `[&>[data-slot=x]]:` -> `*:data-[slot=x]:`) using the project's own Tailwind
 * design system. `pnpm tw:check` reports them (exit 1); `pnpm tw:fix` rewrites them.
 *
 * It only looks at tokens inside quoted strings in src/ and app/ (.ts/.tsx).
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fix = process.argv.includes("--fix");

// @tailwindcss/node is a dependency of @tailwindcss/postcss, so resolve it from there.
const fromPostcss = createRequire(createRequire(path.join(root, "package.json")).resolve("@tailwindcss/postcss"));
const { __unstable__loadDesignSystem } = fromPostcss("@tailwindcss/node");

const cssPath = path.join(root, "app/globals.css");
const ds = await __unstable__loadDesignSystem(fs.readFileSync(cssPath, "utf8"), { base: path.dirname(cssPath) });

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
  }
})(path.join(root, "src"));
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.tsx$/.test(e.name)) files.push(p);
  }
})(path.join(root, "app"));

const cache = new Map();
const canonical = (tok) => {
  if (!cache.has(tok)) {
    let r = tok;
    try { r = ds.canonicalizeCandidates([tok])[0] ?? tok; } catch { /* not a class */ }
    cache.set(tok, r);
  }
  return cache.get(tok);
};

let found = 0;
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  const rel = path.relative(root, file);
  const next = src.replace(/(["'`])((?:(?!\1)[^\n\\]|\\.)*)\1/g, (whole, q, body) => {
    const out = body.split(/(\s+)/).map((tok) => {
      if (!tok || /^\s+$/.test(tok) || !/[:\[\-]/.test(tok)) return tok;
      const c = canonical(tok);
      if (c !== tok) {
        found++;
        if (!fix) console.log(`${rel}: ${tok}  ->  ${c}`);
      }
      return c;
    });
    return q + out.join("") + q;
  });
  if (fix && next !== src) fs.writeFileSync(file, next);
}

if (found === 0) console.log("Tailwind classes are canonical.");
else if (fix) console.log(`Rewrote ${found} class(es).`);
else { console.log(`\n${found} class(es) can be written shorter. Run: pnpm tw:fix`); process.exit(1); }
