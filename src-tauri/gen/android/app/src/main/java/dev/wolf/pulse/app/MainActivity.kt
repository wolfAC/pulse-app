package dev.wolf.pulse.app

import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.ViewTreeObserver
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  @Volatile private var pageReady = false

  // Called from the page (app/layout.tsx) once its splash is in the DOM.
  inner class PulseNativeBridge {
    @JavascriptInterface
    fun splashReady() {
      pageReady = true
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    holdSplashUntilPageLoaded()
  }

  // The WebView is white/transparent until the page paints; match the splash so
  // the hand-off from the OS splash to the in-app splash has no flash.
  override fun onWebViewCreate(webView: WebView) {
    webView.setBackgroundColor(Color.parseColor("#0B1736"))
    webView.addJavascriptInterface(PulseNativeBridge(), "PulseNative")
  }

  // The system splash (navy + P) used to end before the page had painted its own
  // identical splash, so the P vanished for ~0.3s. Keep the system splash on screen
  // (by not letting the activity draw its first frame) until the page reports its splash
  // is in the DOM, so the in-app splash is painted underneath when it goes away.
  // (WebView.progress is 100 while idle, before the URL starts loading, so it can't be used.)
  private fun holdSplashUntilPageLoaded() {
    // No exit animation: the web splash underneath looks the same, so remove it at once.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      splashScreen.setOnExitAnimationListener { it.remove() }
    }

    val content = findViewById<View>(android.R.id.content)
    val startedAt = SystemClock.uptimeMillis()
    content.viewTreeObserver.addOnPreDrawListener(object : ViewTreeObserver.OnPreDrawListener {
      override fun onPreDraw(): Boolean {
        val loaded = pageReady
        val timedOut = SystemClock.uptimeMillis() - startedAt > MAX_HOLD_MS
        if (!loaded && !timedOut) return false // keep the system splash showing
        content.viewTreeObserver.removeOnPreDrawListener(this)
        return true
      }
    })
  }

  private companion object {
    const val MAX_HOLD_MS = 2500L // never block the app if the page is slow to load
  }
}
