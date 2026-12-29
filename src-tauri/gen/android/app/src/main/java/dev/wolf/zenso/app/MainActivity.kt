package dev.wolf.zenso.app

import android.accounts.Account
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.ViewTreeObserver
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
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
import com.google.android.gms.auth.GoogleAuthUtil
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Scope
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

class MainActivity : TauriActivity() {
  @Volatile private var pageReady = false
  @Volatile private var answering = false

  // The look this start opened with; choosing another one is for the next start.
  private val splashLook: Look? by lazy { AppLook.current(applicationContext) }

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

    // The icon and the opening screen in the colours of the settings (AppLook.kt); "" for the app's own.
    @JavascriptInterface
    fun setAppLook(key: String) {
      runOnUiThread { AppLook.choose(this@MainActivity, key) }
    }

    // For the page's own splash (app/layout.tsx): "background,mark,accent,light", or "" for the usual ones.
    @JavascriptInterface
    fun splashColours(): String = splashLook?.let {
      "${it.background},${it.mark},${it.accent},${if (it.light) "light" else "dark"}"
    } ?: ""

    // Native Google account sheet (Credential Manager). The result is posted back
    // to window.__pulseGoogleSignIn(callbackId, {idToken} | {error, cancelled}).
    @JavascriptInterface
    fun googleSignIn(webClientId: String, callbackId: String) {
      runOnUiThread { startGoogleSignIn(webClientId, callbackId) }
    }

    // The assistant's answers (AnswerNotifications.kt, src/lib/notifications/answer-notification.ts).
    @JavascriptInterface
    fun answerStarted() {
      answering = true
      runOnUiThread { AnswerService.start(this@MainActivity) }
    }

    @JavascriptInterface
    fun answerEnded() {
      answering = false
      runOnUiThread { AnswerService.stop(this@MainActivity) }
    }

    @JavascriptInterface
    fun notifyAnswer(title: String, body: String, path: String) {
      AnswerNotifications.ready(this@MainActivity, title, body, path)
    }

    // The chat of a tapped notification, once.
    @JavascriptInterface
    fun takeOpenedPath(): String = synchronized(this@MainActivity) {
      openedPath.also { openedPath = "" }
    }

    // Permission for the app's own folder in Google Drive (src/lib/desktop/drive-android.ts). Posted back to
    // window.__pulseDriveToken(callbackId, {accessToken} | {needsConsent} | {error, cancelled}).
    @JavascriptInterface
    fun driveToken(email: String, interactive: Boolean, staleToken: String, callbackId: String) {
      runOnUiThread { startDriveAuthorization(email, interactive, staleToken, callbackId) }
    }
  }

  private var webViewRef: WebView? = null
  private var openedPath = ""

  private fun keepOpenedPath(intent: Intent?) {
    val path = intent?.getStringExtra(AnswerNotifications.EXTRA_PATH) ?: return
    intent.removeExtra(AnswerNotifications.EXTRA_PATH)
    synchronized(this) { openedPath = path }
    webViewRef?.evaluateJavascript("window.__zensoOpen && window.__zensoOpen()", null)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    keepOpenedPath(intent)
  }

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

  private val driveScope = "https://www.googleapis.com/auth/drive.appdata"
  private var driveCallback: String? = null

  private val driveConsent =
    registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { sheet ->
      val callbackId = driveCallback ?: return@registerForActivityResult
      driveCallback = null
      val answer = try {
        driveAnswer(Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(sheet.data))
      } catch (e: ApiException) {
        driveError(e, sheet.resultCode == RESULT_CANCELED && sheet.data == null)
      }
      replyDrive(callbackId, answer)
    }

  private fun startDriveAuthorization(email: String, interactive: Boolean, staleToken: String, callbackId: String) {
    val request = AuthorizationRequest.builder()
      .setRequestedScopes(listOf(Scope(driveScope)))
      .apply { if (email.isNotEmpty()) setAccount(Account(email, "com.google")) }
      .build()
    lifecycleScope.launch {
      if (staleToken.isNotEmpty()) {
        withContext(Dispatchers.IO) { runCatching { GoogleAuthUtil.clearToken(this@MainActivity, staleToken) } }
      }
      Identity.getAuthorizationClient(this@MainActivity).authorize(request)
        .addOnSuccessListener { result ->
          val sheet = result.pendingIntent
          when {
            !result.hasResolution() || sheet == null -> replyDrive(callbackId, driveAnswer(result))
            !interactive -> replyDrive(callbackId, JSONObject().put("needsConsent", true))
            else -> {
              // One sheet at a time: a second tap answers the first one.
              driveCallback?.let { replyDrive(it, JSONObject().put("error", "cancelled").put("cancelled", true)) }
              driveCallback = callbackId
              driveConsent.launch(IntentSenderRequest.Builder(sheet.intentSender).build())
            }
          }
        }
        .addOnFailureListener { e -> replyDrive(callbackId, driveError(e, false)) }
    }
  }

  private fun driveAnswer(result: AuthorizationResult): JSONObject {
    val token = result.accessToken
    return if (token != null && result.grantedScopes.contains(driveScope)) JSONObject().put("accessToken", token)
    else JSONObject().put("error", "Google Drive access was not allowed")
  }

  private fun driveError(e: Exception, closed: Boolean): JSONObject {
    val cancelled = closed || (e as? ApiException)?.statusCode == CommonStatusCodes.CANCELED
    if (!cancelled) Log.w("ZensoDrive", "Drive permission failed", e)
    return JSONObject().put("error", e.message ?: "Google Drive access failed").put("cancelled", cancelled)
  }

  private fun replyDrive(callbackId: String, answer: JSONObject) {
    webViewRef?.evaluateJavascript(
      "window.__pulseDriveToken && window.__pulseDriveToken(" + JSONObject.quote(callbackId) + "," + answer + ")",
      null,
    )
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    // Under the splash until the page paints.
    splashLook?.let { window.setBackgroundDrawable(ColorDrawable(Color.parseColor(it.background))) }
    super.onCreate(savedInstanceState)
    keepOpenedPath(intent)
    resizeForKeyboard()
    holdSplashUntilPageLoaded()
  }

  // The icon changes once the app is left, but not under an answer that is still being written.
  override fun onStop() {
    super.onStop()
    if (!answering && !isChangingConfigurations) AppLook.applyIcon(applicationContext)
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
    webView.setBackgroundColor(splashLook?.let { Color.parseColor(it.background) } ?: getColor(R.color.pulse_splash_bg))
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
