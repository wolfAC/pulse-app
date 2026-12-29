package dev.wolf.zenso.app

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log

/**
 * The icon on the home screen and the system splash in the colours of the settings (src/lib/desktop/app-look.ts).
 * Android can only show icons that come with the app, so each one is an activity-alias and one of them is on (Looks.kt).
 */
object AppLook {
  private const val KEY = "look"
  private fun prefs(context: Context) = context.getSharedPreferences("app-look", Context.MODE_PRIVATE)

  fun current(context: Context): Look? = lookOf(prefs(context).getString(KEY, "") ?: "")

  /** Keeps the choice and gives the next start its splash. The icon waits for [applyIcon]. */
  fun choose(activity: Activity, key: String) {
    if (key == (prefs(activity).getString(KEY, "") ?: "")) return
    prefs(activity).edit().putString(KEY, key).apply()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      activity.splashScreen.setSplashScreenTheme(lookOf(key)?.splashTheme ?: 0)
    }
  }

  /**
   * Puts the icon on the home screen. Only when the app is left: the launcher takes the old icon away and adds the new one, and
   * some phones close the app while it happens.
   */
  fun applyIcon(context: Context) {
    val wanted = current(context)?.alias ?: DEFAULT_ALIAS
    val packages = context.packageManager
    fun component(alias: String) = ComponentName(context, "${MainActivity::class.java.`package`!!.name}.$alias")
    fun isOn(alias: String) = when (packages.getComponentEnabledSetting(component(alias))) {
      PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
      PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> alias == DEFAULT_ALIAS
      else -> false
    }
    fun set(alias: String, on: Boolean) = packages.setComponentEnabledSetting(
      component(alias),
      if (on) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
      PackageManager.DONT_KILL_APP,
    )
    try {
      // The new one first, so the app always has an icon.
      if (!isOn(wanted)) set(wanted, true)
      LOOK_ALIASES.filter { it != wanted && isOn(it) }.forEach { set(it, false) }
    } catch (e: Exception) {
      Log.w("AppLook", "The icon could not be changed", e)
    }
  }
}
