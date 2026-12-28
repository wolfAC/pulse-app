package dev.wolf.zenso.app

import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.ViewTreeObserver
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.lifecycle.lifecycleScope
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.launch
import org.json.JSONObject

class MainActivity : TauriActivity() {
  @Volatile private var pageReady = false

  // Called from the page (app/layout.tsx) once its splash is in the DOM.
  inner class PulseNativeBridge {
    @JavascriptInterface
    fun splashReady() {
      pageReady = true
    }

    // The clock, battery and navigation icons start out following the phone's light/dark setting.
    // The page (src/lib/desktop/system-bars.ts) says whether what is behind them, at the top and at the
    // bottom of the screen, is light or dark.
    @JavascriptInterface
    fun setLightBars(top: Boolean, bottom: Boolean) {
      runOnUiThread {
        WindowCompat.getInsetsController(window, window.decorView).apply {
          isAppearanceLightStatusBars = top
          isAppearanceLightNavigationBars = bottom
        }
      }
    }

    // Native Google account sheet (Credential Manager). The result is posted back
    // to window.__pulseGoogleSignIn(callbackId, {idToken} | {error, cancelled}).
    @JavascriptInterface
    fun googleSignIn(webClientId: String, callbackId: String) {
      runOnUiThread { startGoogleSignIn(webClientId, callbackId) }
    }
  }

  private var webViewRef: WebView? = null

  private fun startGoogleSignIn(webClientId: String, callbackId: String) {
    val option = GetGoogleIdOption.Builder()
      .setFilterByAuthorizedAccounts(false)
      .setServerClientId(webClientId)
      .build()
    val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
    lifecycleScope.launch {
      val result = JSONObject()
      try {
        val response = CredentialManager.create(this@MainActivity)
          .getCredential(this@MainActivity, request)
        val credential = response.credential
        if (credential is CustomCredential &&
          credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
        ) {
          result.put("idToken", GoogleIdTokenCredential.createFrom(credential.data).idToken)
        } else {
          result.put("error", "Unexpected credential type")
        }
      } catch (e: GetCredentialCancellationException) {
        result.put("error", "cancelled").put("cancelled", true)
      } catch (e: GetCredentialException) {
        result.put("error", e.message ?: e.type)
      } catch (e: Exception) {
        result.put("error", e.message ?: "Google sign-in failed")
      }
      webViewRef?.evaluateJavascript(
        "window.__pulseGoogleSignIn && window.__pulseGoogleSignIn(" +
          JSONObject.quote(callbackId) + "," + result.toString() + ")",
        null,
      )
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    resizeForKeyboard()
    holdSplashUntilPageLoaded()
  }

  // Edge-to-edge windows are not resized for the on-screen keyboard: it just covers the bottom of
  // the WebView, which then pans the page past the screen. Shrink the content by the keyboard's
  // height instead, so the page's viewport (and its dvh units) get smaller and nothing scrolls away.
  private fun resizeForKeyboard() {
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
      view.setPadding(0, 0, 0, keyboard)
      if (keyboard == 0) return@setOnApplyWindowInsetsListener insets
      // The keyboard now sits below the content, so the page must not also reserve room for the
      // keyboard or the navigation bar underneath it.
      val nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars())
      WindowInsetsCompat.Builder(insets)
        .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
        .setInsets(WindowInsetsCompat.Type.navigationBars(), Insets.of(nav.left, nav.top, nav.right, 0))
        .build()
    }
  }

  // The WebView is white/transparent until the page paints; match the splash (day or night) so
  // the hand-off from the OS splash to the in-app splash has no flash.
  override fun onWebViewCreate(webView: WebView) {
    webView.setBackgroundColor(getColor(R.color.pulse_splash_bg))
    webViewRef = webView
    webView.addJavascriptInterface(PulseNativeBridge(), "PulseNative")
  }

  // The system splash used to end before the page had painted its own identical
  // splash, so the logo vanished for ~0.3s. Keep the system splash on screen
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
