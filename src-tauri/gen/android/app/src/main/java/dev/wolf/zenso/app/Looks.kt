package dev.wolf.zenso.app

// Written by scripts/android-looks.mjs

/** One icon and opening screen: the activity-alias with its icon, the theme for the system splash and the splash's colours. */
class Look(val alias: String, val splashTheme: Int, val background: String, val mark: String, val accent: String, val light: Boolean)

const val DEFAULT_ALIAS = "IconDefault"

fun lookOf(key: String): Look? = when (key) {
  "indigo" -> Look("IconIndigo", R.style.Theme_pulse_indigo, "#e6eaff", "#0e1440", "#3d4fe0", true)
  "ocean" -> Look("IconOcean", R.style.Theme_pulse_ocean, "#dff0f3", "#06232e", "#0b5f7e", true)
  "forest" -> Look("IconForest", R.style.Theme_pulse_forest, "#f1ecda", "#10261d", "#1e5540", true)
  "clay" -> Look("IconClay", R.style.Theme_pulse_clay, "#fbe9dc", "#381507", "#bf4a24", true)
  "wine" -> Look("IconWine", R.style.Theme_pulse_wine, "#fbe5e6", "#340b18", "#84203f", true)
  "plum" -> Look("IconPlum", R.style.Theme_pulse_plum, "#f1e6f8", "#261033", "#5e2b7e", true)
  "black_and_white" -> Look("IconBlackAndWhite", R.style.Theme_pulse_black_and_white, "#ffffff", "#000000", "#8c8c8c", true)
  "midnight" -> Look("IconMidnight", R.style.Theme_pulse_midnight, "#0c1024", "#f1f3ff", "#5568f7", false)
  "lagoon" -> Look("IconLagoon", R.style.Theme_pulse_lagoon, "#0a171e", "#e8f6fc", "#7ccbea", false)
  "mint" -> Look("IconMint", R.style.Theme_pulse_mint, "#0b1a15", "#eaf9f2", "#93e5c3", false)
  "amber" -> Look("IconAmber", R.style.Theme_pulse_amber, "#19130a", "#fff6e3", "#ffc24b", false)
  "coral" -> Look("IconCoral", R.style.Theme_pulse_coral, "#1d0f10", "#ffefeb", "#ff927c", false)
  "lilac" -> Look("IconLilac", R.style.Theme_pulse_lilac, "#150f1f", "#f5eeff", "#c9a6ff", false)
  "white_and_black" -> Look("IconWhiteAndBlack", R.style.Theme_pulse_white_and_black, "#000000", "#ffffff", "#8c8c8c", false)
  else -> null
}

val LOOK_ALIASES = listOf(DEFAULT_ALIAS, "IconIndigo", "IconOcean", "IconForest", "IconClay", "IconWine", "IconPlum", "IconBlackAndWhite", "IconMidnight", "IconLagoon", "IconMint", "IconAmber", "IconCoral", "IconLilac", "IconWhiteAndBlack")
