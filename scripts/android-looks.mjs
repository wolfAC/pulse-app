// Writes the Android app icons and opening screens for every ready-made pair of colours (src/lib/prefs/accents.ts).
// Run it after changing the pairs: node scripts/android-looks.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const main = path.join(root, "src-tauri/gen/android/app/src/main");
const source = fs.readFileSync(path.join(root, "src/lib/prefs/accents.ts"), "utf8");

export const looks = [...source.matchAll(/\{ label: "([^"]+)", top: "(#\w{6})", topInk: "#\w{6}", below: "(#\w{6})", ink: "(#\w{6})"(, dark: true)? \}/g)].map(
  ([, label, top, below, ink, dark]) => ({
    key: label.toLowerCase().replace(/\W+/g, "_"),
    alias: `Icon${label.replace(/(?:^|\W+)(\w)/g, (_, c) => c.toUpperCase())}`,
    top,
    below,
    ink,
    // Pure black or white is already the ink, so the logo's lower half and the icon's cut are grey, as in the app.
    accent: /black/i.test(label) ? "#8c8c8c" : top,
    cut: /black/i.test(label) ? "#8c8c8c" : ink,
    light: !dark,
  }),
);
if (looks.length !== 14) throw new Error(`Expected 14 pairs in accents.ts, found ${looks.length}`);

const note = "<!-- Written by scripts/android-looks.mjs -->";
const vector = (body) => `<?xml version="1.0" encoding="utf-8"?>
${note}
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
${body}
</vector>
`;
/** The two halves drawn out past every mask, like ic_launcher_full.xml: the top colour, the cut and the lower colour. */
export const icon = ({ top, below, cut }) => vector(`    <path android:fillColor="${cut}" android:pathData="M0,0H108V108H0Z" />
    <group android:translateX="3.77" android:translateY="3.77" android:scaleX="0.8372" android:scaleY="0.8372">
        <path android:fillColor="${top}" android:pathData="M-10,-10H130V70.75H53.24L91.24,40.75H-10Z" />
        <path android:fillColor="${below}" android:pathData="M130,130H-10V49.25H66.76L28.76,79.25H130Z" />
    </group>`);
/** The mark on the opening screen, like ic_launcher_foreground.xml. */
export const mark = (upper, lower, size = 0.5) => vector(`    <group android:translateX="${54 - 60 * size}" android:translateY="${54 - 60 * size}" android:scaleX="${size}" android:scaleY="${size}">
        <path android:fillColor="${upper}" android:pathData="M21.55,40.75H91.24L53.24,70.75H101.63A43,43 0 0 0 21.55,40.75Z" />
        <path android:fillColor="${lower}" android:pathData="M98.45,79.25H28.76L66.76,49.25H18.37A43,43 0 0 0 98.45,79.25Z" />
    </group>`);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(main, file)), { recursive: true });
    fs.writeFileSync(path.join(main, file), text);
  };
  write("res/drawable/ic_monochrome.xml", mark("#FFFFFF", "#FFFFFF", 0.55));
  for (const l of looks) {
    write(`res/drawable/look_full_${l.key}.xml`, icon(l));
    // Android 7 has no adaptive icons and shows the drawing itself.
    write(`res/drawable/look_icon_${l.key}.xml`, icon(l));
    write(
      `res/drawable-v26/look_icon_${l.key}.xml`,
      `<?xml version="1.0" encoding="utf-8"?>\n${note}\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <background android:drawable="@android:color/transparent"/>\n  <foreground android:drawable="@drawable/look_full_${l.key}"/>\n  <monochrome android:drawable="@drawable/ic_monochrome"/>\n</adaptive-icon>\n`,
    );
    write(`res/drawable/look_mark_${l.key}.xml`, mark(l.ink, l.accent));
  }
  const styles = looks.map(
    (l) => `    <style name="Theme.pulse.${l.key}" parent="Theme.pulse">
        <item name="android:windowSplashScreenBackground">${l.below}</item>
        <item name="android:windowSplashScreenAnimatedIcon">@drawable/look_mark_${l.key}</item>
        <item name="android:windowLightStatusBar">${l.light}</item>
        <item name="android:windowLightNavigationBar">${l.light}</item>
    </style>`,
  );
  write("res/values-v31/looks.xml", `${note}\n<resources>\n${styles.join("\n")}\n</resources>\n`);
  write(
    "java/dev/wolf/zenso/app/Looks.kt",
    `package dev.wolf.zenso.app

// Written by scripts/android-looks.mjs

/** One icon and opening screen: the activity-alias with its icon, the theme for the system splash and the splash's colours. */
class Look(val alias: String, val splashTheme: Int, val background: String, val mark: String, val accent: String, val light: Boolean)

const val DEFAULT_ALIAS = "IconDefault"

fun lookOf(key: String): Look? = when (key) {
${looks.map((l) => `  "${l.key}" -> Look("${l.alias}", R.style.Theme_pulse_${l.key}, "${l.below}", "${l.ink}", "${l.accent}", ${l.light})`).join("\n")}
  else -> null
}

val LOOK_ALIASES = listOf(DEFAULT_ALIAS, ${looks.map((l) => `"${l.alias}"`).join(", ")})
`,
  );
  const alias = (name, iconRef, on) => `        <activity-alias
            android:name=".${name}"
            android:targetActivity=".MainActivity"
            android:enabled="${on}"
            android:exported="true"
            android:icon="${iconRef}"
            android:label="@string/main_activity_title">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
                <!-- AndroidTV support -->
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
            </intent-filter>
        </activity-alias>`;
  const manifest = path.join(main, "AndroidManifest.xml");
  const [start, end] = ["        <!-- LOOKS (scripts/android-looks.mjs): one is on at a time, and has the icon on the home screen. -->", "        <!-- /LOOKS -->"];
  const text = fs.readFileSync(manifest, "utf8");
  const [a, b] = [text.indexOf(start), text.indexOf(end)];
  if (a < 0 || b < 0) throw new Error("The LOOKS block is missing from AndroidManifest.xml");
  const block = [alias("IconDefault", "@mipmap/ic_launcher", true), ...looks.map((l) => alias(l.alias, `@drawable/look_icon_${l.key}`, false))].join("\n");
  fs.writeFileSync(manifest, `${text.slice(0, a)}${start}\n${block}\n${text.slice(b)}`);
  console.log(`${looks.length} looks written`);
}
