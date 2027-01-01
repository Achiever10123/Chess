package com.example.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.Locale
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import okhttp3.ConnectionSpec
import okhttp3.OkHttpClient
import okhttp3.Request

sealed interface ApkDownloadResult {
    data class Success(val apkFile: File, val bytesWritten: Long) : ApkDownloadResult
    data class Error(val message: String) : ApkDownloadResult
}

data class ApkDownloadProgress(
    val downloadedBytes: Long,
    val totalBytes: Long,
    val percent: Int
)

/**
 * Streams a verified GitHub Releases APK into app-private cache storage
 * (no broad storage permissions required) and launches the Android system
 * package installer through a scoped FileProvider URI.
 */
class InAppApkDownloader(
    context: Context,
    private val httpClient: OkHttpClient = defaultClient()
) {
    private val appContext = context.applicationContext
    private val updatesDir: File = File(appContext.cacheDir, UPDATES_DIR_NAME).apply { mkdirs() }
    private val finalApkFile: File = File(updatesDir, APK_FILE_NAME)

    fun getDownloadedApk(): File? =
        finalApkFile.takeIf { it.exists() && it.length() > 4L && hasZipMagic(it) }

    fun canRequestPackageInstalls(): Boolean =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            appContext.packageManager.canRequestPackageInstalls()
        } else {
            true
        }

    fun openInstallPermissionSettings(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true
        return try {
            val intent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${appContext.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            appContext.startActivity(intent)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed opening unknown app sources settings", e)
            false
        }
    }

    fun launchInstaller(apkFile: File = finalApkFile): Boolean {
        if (!apkFile.exists() || !hasZipMagic(apkFile)) {
            Log.w(TAG, "Cannot launch installer: missing or invalid APK file")
            return false
        }
        return try {
            val contentUri = FileProvider.getUriForFile(
                appContext,
                "${appContext.packageName}.fileprovider",
                apkFile
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(contentUri, APK_MIME_TYPE)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            appContext.startActivity(intent)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed launching system package installer", e)
            false
        }
    }

    suspend fun downloadApk(
        rawUrl: String,
        expectedTotalBytes: Long = 0L,
        onProgress: (ApkDownloadProgress) -> Unit
    ): ApkDownloadResult = withContext(Dispatchers.IO) {
        if (!isAllowedDownloadUrl(rawUrl)) {
            return@withContext ApkDownloadResult.Error("Download link failed security validation.")
        }

        updatesDir.mkdirs()
        val tempFile = File(updatesDir, "$APK_FILE_NAME.part")
        if (tempFile.exists()) tempFile.delete()

        try {
            val request = Request.Builder()
                .url(rawUrl)
                .header("User-Agent", USER_AGENT)
                .header("Accept", "application/octet-stream, application/vnd.android.package-archive")
                .get()
                .build()

            httpClient.newCall(request).execute().use { response ->
                val finalUrl = response.request.url.toString()
                if (!isAllowedDownloadUrl(finalUrl)) {
                    return@withContext ApkDownloadResult.Error("Redirect host was blocked for security.")
                }
                if (!response.isSuccessful) {
                    return@withContext ApkDownloadResult.Error(
                        "Download failed (HTTP ${response.code})."
                    )
                }

                val body = response.body ?: return@withContext ApkDownloadResult.Error(
                    "Empty response while downloading update."
                )
                val contentLength = body.contentLength().takeIf { it > 0L }
                    ?: expectedTotalBytes.coerceAtLeast(0L)
                if (contentLength > MAX_APK_BYTES) {
                    return@withContext ApkDownloadResult.Error("Update file exceeded the maximum allowed size.")
                }

                var totalRead = 0L
                var lastReportedAtMs = 0L
                var lastPercent = -1
                val buffer = ByteArray(16 * 1024)

                body.byteStream().use { input ->
                    FileOutputStream(tempFile).use { output ->
                        while (true) {
                            currentCoroutineContext().ensureActive()
                            val read = input.read(buffer)
                            if (read == -1) break
                            totalRead += read
                            if (totalRead > MAX_APK_BYTES) {
                                throw IOException("Update file exceeded maximum size")
                            }
                            output.write(buffer, 0, read)

                            val now = System.currentTimeMillis()
                            val pct = if (contentLength > 0L) {
                                ((totalRead * 100L) / contentLength).toInt().coerceIn(0, 100)
                            } else {
                                -1
                            }
                            if (now - lastReportedAtMs >= PROGRESS_INTERVAL_MS || (pct >= 0 && pct != lastPercent && pct % 2 == 0)) {
                                lastReportedAtMs = now
                                lastPercent = pct
                                onProgress(ApkDownloadProgress(totalRead, contentLength, pct.coerceAtLeast(0)))
                            }
                        }
                        output.flush()
                    }
                }

                if (totalRead < 4L || !hasZipMagic(tempFile)) {
                    tempFile.delete()
                    return@withContext ApkDownloadResult.Error(
                        "Downloaded file is not a valid Android APK."
                    )
                }

                if (finalApkFile.exists()) finalApkFile.delete()
                if (!tempFile.renameTo(finalApkFile)) {
                    tempFile.copyTo(finalApkFile, overwrite = true)
                    tempFile.delete()
                }

                onProgress(ApkDownloadProgress(totalRead, totalRead, 100))
                ApkDownloadResult.Success(finalApkFile, totalRead)
            }
        } catch (e: CancellationException) {
            tempFile.delete()
            throw e
        } catch (e: IOException) {
            tempFile.delete()
            Log.w(TAG, "Network or IO error downloading APK", e)
            ApkDownloadResult.Error("Download interrupted. Check your connection and retry.")
        } catch (e: Exception) {
            tempFile.delete()
            Log.e(TAG, "Unexpected error downloading APK", e)
            ApkDownloadResult.Error("Could not download the update.")
        }
    }

    fun cleanupStaleFiles() {
        try {
            updatesDir.listFiles()?.forEach { file ->
                if (file.name.endsWith(".part")) file.delete()
            }
        } catch (_: Exception) {
        }
    }

    companion object {
        private const val TAG = "InAppApkDownloader"
        private const val UPDATES_DIR_NAME = "updates"
        private const val APK_FILE_NAME = "cooked-chess-update.apk"
        private const val APK_MIME_TYPE = "application/vnd.android.package-archive"
        private const val USER_AGENT = "CookedChessLab/1.0 (Android; contact: silentzy97@gmail.com)"
        private const val MAX_APK_BYTES = 150L * 1024L * 1024L
        private const val PROGRESS_INTERVAL_MS = 120L

        private val ALLOWED_HOSTS = setOf(
            "github.com",
            "www.github.com",
            "objects.githubusercontent.com",
            "github-releases.githubusercontent.com",
            "release-assets.githubusercontent.com"
        )

        fun isAllowedDownloadUrl(url: String): Boolean {
            if (url.isBlank()) return false
            val parsed = Uri.parse(url)
            val scheme = parsed.scheme?.lowercase(Locale.ROOT)
            val host = parsed.host?.lowercase(Locale.ROOT)
            return scheme == "https" && host != null && host in ALLOWED_HOSTS
        }

        fun hasZipMagic(file: File): Boolean {
            if (!file.exists() || file.length() < 4L) return false
            return try {
                file.inputStream().use { input ->
                    val header = ByteArray(4)
                    input.read(header) == 4 &&
                        header[0] == 0x50.toByte() && // 'P'
                        header[1] == 0x4B.toByte() && // 'K'
                        header[2] == 0x03.toByte() &&
                        header[3] == 0x04.toByte()
                }
            } catch (_: Exception) {
                false
            }
        }

        private fun defaultClient(): OkHttpClient =
            OkHttpClient.Builder()
                .connectionSpecs(listOf(ConnectionSpec.MODERN_TLS, ConnectionSpec.COMPATIBLE_TLS))
                .connectTimeout(15, TimeUnit.SECONDS)
                .readTimeout(60, TimeUnit.SECONDS)
                .callTimeout(5, TimeUnit.MINUTES)
                .followRedirects(true)
                .followSslRedirects(true)
                .build()
    }
}
