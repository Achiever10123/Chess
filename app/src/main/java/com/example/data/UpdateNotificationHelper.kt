package com.example.data

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.R

/**
 * Posts a single local notification per new verified GitHub release.
 * Tapping the notification opens the release page in the user's browser
 * (never triggers direct APK installation).
 */
class UpdateNotificationHelper(
    context: Context,
    private val backupStore: NativeBackupStore,
    private val canPostCheck: () -> Boolean = { hasNotificationPermission(context.applicationContext) }
) {
    private val appContext = context.applicationContext

    fun ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = appContext.getSystemService(NotificationManager::class.java) ?: return
            if (manager.getNotificationChannel(CHANNEL_ID) != null) return
            val channel = NotificationChannel(
                CHANNEL_ID,
                appContext.getString(R.string.update_notification_channel_name),
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = appContext.getString(R.string.update_notification_channel_desc)
            }
            manager.createNotificationChannel(channel)
        }
    }

    /**
     * Returns true if a notification was posted for this release version,
     * or false if skipped (unsafe URL, already notified, or missing permission).
     */
    fun notifyIfNewUpdate(result: UpdateCheckResult.UpdateAvailable): Boolean {
        val version = result.latestVersion.trim()
        if (version.isEmpty()) return false
        if (!AppUpdateChecker.isAllowedReleaseUrl(result.releaseUrl)) {
            Log.w(TAG, "Blocked notification for unverified release URL")
            return false
        }
        if (backupStore.getLastNotifiedVersion() == version) {
            return false
        }
        if (!canPostCheck()) {
            return false
        }

        ensureChannel()

        val viewIntent = Intent(Intent.ACTION_VIEW, Uri.parse(result.releaseUrl)).apply {
            addCategory(Intent.CATEGORY_BROWSABLE)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val pendingIntent = PendingIntent.getActivity(
            appContext,
            NOTIFICATION_REQUEST_CODE,
            viewIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val title = appContext.getString(R.string.update_notification_title, version)
        val defaultText = appContext.getString(R.string.update_notification_default_text)
        val body = result.releaseNotes.trim().ifEmpty { defaultText }

        val notification = NotificationCompat.Builder(appContext, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_chess)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(pendingIntent)
            .build()

        return try {
            NotificationManagerCompat.from(appContext).notify(NOTIFICATION_ID, notification)
            backupStore.saveLastNotifiedVersion(version)
            true
        } catch (e: SecurityException) {
            Log.w(TAG, "Missing notification permission when posting update alert", e)
            false
        }
    }

    companion object {
        private const val TAG = "UpdateNotification"
        const val CHANNEL_ID = "cooked_chess_updates"
        const val NOTIFICATION_ID = 4102
        private const val NOTIFICATION_REQUEST_CODE = 4102

        fun hasNotificationPermission(context: Context): Boolean {
            val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
            } else {
                true
            }
            return granted && NotificationManagerCompat.from(context).areNotificationsEnabled()
        }
    }
}
