package dev.wolf.zenso.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/** Notifications of the assistant (src/lib/notifications/answer-notification.ts). */
object AnswerNotifications {
  const val EXTRA_PATH = "zenso_path"
  private const val READY = "assistant_ready"
  private const val WORKING = "assistant_working"
  private const val TAG = "answer"

  private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

  private fun channel(context: Context, id: String, name: String, importance: Int) {
    if (Build.VERSION.SDK_INT >= 26) manager(context).createNotificationChannel(NotificationChannel(id, name, importance))
  }

  /** Opens the app, at `path` when one is given. */
  private fun open(context: Context, path: String?): PendingIntent {
    val intent = Intent(context, MainActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    if (path != null) intent.putExtra(EXTRA_PATH, path)
    return PendingIntent.getActivity(
      context, path.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun builder(context: Context, channel: String) = NotificationCompat.Builder(context, channel)
    .setSmallIcon(R.drawable.ic_notification)
    .setColor(0xFF5B6BFF.toInt())

  /** One per chat: a newer answer in the same chat replaces the older one. */
  fun ready(context: Context, title: String, body: String, path: String) {
    channel(context, READY, "Assistant answers", NotificationManager.IMPORTANCE_HIGH)
    // An answer can hold amounts or health data, so a locked screen that hides private content shows only this.
    val locked = builder(context, READY).setContentTitle("Your answer is ready").build()
    val note = builder(context, READY)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setContentIntent(open(context, path))
      .setAutoCancel(true)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .setPublicVersion(locked)
      .build()
    try {
      manager(context).notify(TAG, path.hashCode(), note)
    } catch (e: SecurityException) {
      Log.w("ZensoAnswer", "Notifications are not allowed", e)
    }
  }

  fun working(context: Context): Notification {
    channel(context, WORKING, "Assistant at work", NotificationManager.IMPORTANCE_LOW)
    return builder(context, WORKING)
      .setContentTitle("Writing your answer")
      .setContentIntent(open(context, null))
      .setOngoing(true)
      .setSilent(true)
      .build()
  }
}

/**
 * Keeps Android from freezing the app while it writes an answer in the background. A "short service": Android gives it about
 * three minutes and shows its notification only when it takes longer than a few seconds.
 */
class AnswerService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val type = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE else 0
    try {
      ServiceCompat.startForeground(this, 1, AnswerNotifications.working(this), type)
    } catch (e: Exception) {
      Log.w("ZensoAnswer", "Could not keep the app awake", e)
      stopSelf()
    }
    return START_NOT_STICKY
  }

  override fun onTimeout(startId: Int) = stopSelf()

  companion object {
    fun start(context: Context) {
      try {
        context.startForegroundService(Intent(context, AnswerService::class.java))
      } catch (e: Exception) {
        // Already in the background: Android does not allow a start from there.
        Log.w("ZensoAnswer", "Could not start", e)
      }
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, AnswerService::class.java))
    }
  }
}
