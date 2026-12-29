import { inkOn, lightness } from "./colour";

/** Two colours for the whole app: `top` for the upper plate, `below` for the page, each with the ink that reads on it. */
export interface ColourPair {
  label: string;
  top: string;
  topInk: string;
  below: string;
  ink: string;
  /** The page is dark. */
  dark?: boolean;
  /** The pair whose special greys it needs: pure black or white has no darker or lighter shade of its own. */
  look?: string;
}

/**
 * The pairs of the settings, picked by hand. Plain sRGB, so they look the same on every screen. Text has 4.5:1 or more on
 * `top` and 13:1 or more on `below`; the two stand apart by 4:1 or more. `prefs.primaryColor` holds the `top` of the one in
 * use, and with it whether the app is light or dark. Both lists have the same order: the same place is the matching pair.
 */
export const LIGHT_PAIRS: readonly ColourPair[] = [
  { label: "Indigo", top: "#3d4fe0", topInk: "#ffffff", below: "#e6eaff", ink: "#0e1440" },
  { label: "Ocean", top: "#0b5f7e", topInk: "#ffffff", below: "#dff0f3", ink: "#06232e" },
  { label: "Forest", top: "#1e5540", topInk: "#ffffff", below: "#f1ecda", ink: "#10261d" },
  { label: "Clay", top: "#bf4a24", topInk: "#ffffff", below: "#fbe9dc", ink: "#381507" },
  { label: "Wine", top: "#84203f", topInk: "#ffffff", below: "#fbe5e6", ink: "#340b18" },
  { label: "Plum", top: "#5e2b7e", topInk: "#ffffff", below: "#f1e6f8", ink: "#261033" },
  { label: "Black and white", top: "#000000", topInk: "#ffffff", below: "#ffffff", ink: "#000000" },
];
export const DARK_PAIRS: readonly ColourPair[] = [
  { label: "Midnight", top: "#5568f7", topInk: "#ffffff", below: "#0c1024", ink: "#f1f3ff", dark: true },
  { label: "Lagoon", top: "#7ccbea", topInk: "#07202b", below: "#0a171e", ink: "#e8f6fc", dark: true },
  { label: "Mint", top: "#93e5c3", topInk: "#0a1f18", below: "#0b1a15", ink: "#eaf9f2", dark: true },
  { label: "Amber", top: "#ffc24b", topInk: "#241700", below: "#19130a", ink: "#fff6e3", dark: true },
  { label: "Coral", top: "#ff927c", topInk: "#2b0c07", below: "#1d0f10", ink: "#ffefeb", dark: true },
  { label: "Lilac", top: "#c9a6ff", topInk: "#1c0b36", below: "#150f1f", ink: "#f5eeff", dark: true },
  { label: "White and black", top: "#ffffff", topInk: "#000000", below: "#000000", ink: "#ffffff", dark: true },
];
const PAIRS = [...LIGHT_PAIRS, ...DARK_PAIRS];

const topOf = (label: string): string => (PAIRS.find((p) => p.label === label) ?? PAIRS[0]).top;

export const DEFAULT_PRIMARY_COLOR = topOf("Indigo");

/** Colours of earlier versions, moved to the nearest pair of today. */
const RETIRED: Record<string, string> = {
  "oklch(0.65 0.2 250)": topOf("Indigo"), // the first default
  "oklch(0.60 0.2 220)": topOf("Ocean"),
  "oklch(0.65 0.22 300)": topOf("Plum"),
  "oklch(0.65 0.15 200)": topOf("Ocean"),
  "oklch(0.65 0.18 145)": topOf("Forest"),
  "oklch(0.70 0.18 75)": topOf("Clay"),
  "oklch(0.60 0.22 15)": topOf("Wine"),
  "oklch(0.65 0.2 330)": topOf("Plum"),
  "oklch(0.68 0.2 45)": topOf("Clay"),
  "oklch(0.749 0.128 269.9)": topOf("Indigo"),
  "oklch(0.72 0.115 294)": topOf("Plum"),
  "oklch(0.72 0.1 336)": topOf("Plum"),
  "oklch(0.72 0.108 14)": topOf("Wine"),
  "oklch(0.72 0.085 43)": topOf("Clay"),
  "oklch(0.72 0.064 157)": topOf("Forest"),
  "oklch(0.72 0.05 194)": topOf("Ocean"),
  "oklch(0.72 0.073 240)": topOf("Ocean"),
  "oklch(0 0 0)": topOf("Black and white"),
  "oklch(1 0 0)": topOf("White and black"),
};
export const currentAccent = (saved: string): string => RETIRED[saved] ?? saved;

const CUSTOM = /^custom:(#[0-9a-f]{6})\/(#[0-9a-f]{6})$/;
/** Two colours of one's own, as `prefs.primaryColor` keeps them. */
export const customValue = (top: string, below: string): string => `custom:${top}/${below}`;
export const isCustom = (saved: string): boolean => CUSTOM.test(saved);

export function customPair(top: string, below: string): ColourPair {
  const ink = inkOn(below);
  const dark = ink === "#ffffff";
  const look = !dark && lightness(top) < 0.01 ? "Black and white" : dark && lightness(top) > 0.9 ? "White and black" : undefined;
  return { label: "Custom", top, topInk: inkOn(top), below, ink, dark, look };
}

/** The pair of a saved colour: the `top` of one of the lists, or a custom one. */
export const pairOf = (saved: string): ColourPair => {
  const own = CUSTOM.exec(saved);
  return own ? customPair(own[1], own[2]) : (PAIRS.find((p) => p.top === saved) ?? PAIRS[0]);
};

/** The same colour for the other theme: Indigo and Midnight, Forest and Mint, and so on. */
export const inTheme = (pair: ColourPair, dark: boolean): ColourPair => {
  if (!!pair.dark === dark) return pair;
  const [from, to] = dark ? [LIGHT_PAIRS, DARK_PAIRS] : [DARK_PAIRS, LIGHT_PAIRS];
  return to[from.indexOf(pair)] ?? to[0];
};

/** Whether a plate of this colour is light, so that what lies on it has to be dark. Every pair has one of the two inks. */
export const isLightTop = (pair: ColourPair): boolean => pair.topInk !== "#ffffff";
