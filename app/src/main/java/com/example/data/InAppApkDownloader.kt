package com.example.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.content.FileProvider
import java.io.BufferedOutputStream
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
    val percent: Int,
    val buffering: Boolean = false
)

/**
 * Streams a verified GitHub Releases APK into app-private cache storage
 * (no broad storage permissions required) and launches the Android system
 * package installer through a scoped FileProvider URI.
 * Automatically resumes with HTTP Range requests and keeps buffering on
 * transient network drops until the download completes or is cancelled.
 */
class InAppApkDownloader(
    context: Context,
    private val httpClient: OkHttpClient = defaultClient(),
    private val retryDelayMs: (Int) -> Long = { attempt ->
        val shifted = 1L shl attempt.coerceIn(0, 3)
        (BASE_RETRY_DELAY_MS * shifted).coerceAtMost(MAX_RETRY_DELAY_MS)
    }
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
        val urlMetaFile = File(updatesDir, "$APK_FILE_NAME.part.url")
        val previousUrl = try {
            urlMetaFile.takeIf { it.exists() }?.readText()?.trim().orEmpty()
        } catch (_: Exception) {
            ""
        }
        val canResumeExisting = previousUrl == rawUrl &&
            tempFile.exists() &&
            tempFile.length() > 0L &&
            (expectedTotalBytes <= 0L || tempFile.length() < expectedTotalBytes)
        if (!canResumeExisting) {
            if (tempFile.exists()) tempFile.delete()
            try {
                urlMetaFile.writeText(rawUrl)
            } catch (_: Exception) {
            }
        }

        var totalRead = if (canResumeExisting) tempFile.length() else 0L
        var knownTotal = expectedTotalBytes.coerceAtLeast(0L)
        var consecutiveFailures = 0
        var lastReportedAtMs = 0L
        var lastPercent = -1
        val buffer = ByteArray(IO_BUFFER_BYTES)

        fun currentPercent(): Int =
            if (knownTotal > 0L) {
                ((totalRead * 100L) / knownTotal).toInt().coerceIn(0, 100)
            } else {
                0
            }

        suspend fun waitAndBuffer() {
            currentCoroutineContext().ensureActive()
            onProgress(
                ApkDownloadProgress(
                    downloadedBytes = totalRead,
                    totalBytes = knownTotal,
                    percent = currentPercent(),
                    buffering = true
                )
            )
            val waitMs = retryDelayMs(consecutiveFailures).coerceAtLeast(0L)
            consecutiveFailures++
            if (waitMs > 0L) {
                kotlinx.coroutines.delay(waitMs)
            }
            currentCoroutineContext().ensureActive()
        }

        try {
            while (true) {
                currentCoroutineContext().ensureActive()
                val reqBuilder = Request.Builder()
                    .url(rawUrl)
                    .header("User-Agent", USER_AGENT)
                    .header("Accept", "application/octet-stream, application/vnd.android.package-archive")
                    .header("Accept-Encoding", "identity")
                    .get()
                if (totalRead > 0L) {
                    reqBuilder.header("Range", "bytes=$totalRead-")
                }

                var madeProgress = false
                try {
                    httpClient.newCall(reqBuilder.build()).execute().use { response ->
                        val finalUrl = response.request.url.toString()
                        if (!isAllowedDownloadUrl(finalUrl)) {
                            tempFile.delete()
                            return@withContext ApkDownloadResult.Error("Redirect host was blocked for security.")
                        }

                        val code = response.code
                        if (code == 416) {
                            if (totalRead > 4L && hasZipMagic(tempFile)) {
                                if (finalApkFile.exists()) finalApkFile.delete()
                                if (!tempFile.renameTo(finalApkFile)) {
                                    tempFile.copyTo(finalApkFile, overwrite = true)
                                    tempFile.delete()
                                }
                                urlMetaFile.delete()
                                onProgress(ApkDownloadProgress(totalRead, totalRead, 100, buffering = false))
                                return@withContext ApkDownloadResult.Success(finalApkFile, totalRead)
                            }
                            tempFile.delete()
                            totalRead = 0L
                            throw IOException("Range reset needed")
                        }

                        if (code == 408 || code == 429 || code in 500..599) {
                            throw IOException("Transient HTTP $code")
                        }

                        if (!response.isSuccessful) {
                            tempFile.delete()
                            return@withContext ApkDownloadResult.Error(
                                "Download failed (HTTP $code)."
                            )
                        }

                        val body = response.body ?: throw IOException("Empty response body")
                        val contentRange = if (code == 206) parseContentRange(response.header("Content-Range")) else null
                        val isPartial = code == 206 && totalRead > 0L && (contentRange == null || contentRange.first == totalRead)
                        if (!isPartial) {
                            // Server ignored Range, mismatched offset, or first attempt; restart cleanly
                            totalRead = 0L
                        }

                        val rangeTotal = if (isPartial) contentRange?.second else null
                        val headerLen = response.header("Content-Length")?.trim()?.toLongOrNull()?.takeIf { it > 0L }
                        val bodyLen = headerLen ?: body.contentLength().takeIf { it > 0L }
                        knownTotal = when {
                            rangeTotal != null && rangeTotal > 0L -> rangeTotal
                            isPartial && bodyLen != null -> totalRead + bodyLen
                            !isPartial && bodyLen != null -> maxOf(bodyLen, expectedTotalBytes.coerceAtLeast(0L))
                            else -> knownTotal
                        }
                        if (knownTotal > MAX_APK_BYTES) {
                            tempFile.delete()
                            return@withContext ApkDownloadResult.Error("Update file exceeded the maximum allowed size.")
                        }

                        val expectedRemaining = if (isPartial && knownTotal > 0L) (knownTotal - totalRead).coerceAtLeast(0L) else bodyLen
                        var bytesThisAttempt = 0L

                        body.byteStream().use { input ->
                            BufferedOutputStream(FileOutputStream(tempFile, isPartial), IO_BUFFER_BYTES).use { output ->
                                while (true) {
                                    currentCoroutineContext().ensureActive()
                                    val read = input.read(buffer)
                                    if (read == -1) break
                                    totalRead += read
                                    bytesThisAttempt += read
                                    if (bytesThisAttempt > 0L) {
                                        madeProgress = true
                                        consecutiveFailures = 0
                                    }
                                    if (totalRead > MAX_APK_BYTES) {
                                        tempFile.delete()
                                        return@withContext ApkDownloadResult.Error("Update file exceeded the maximum allowed size.")
                                    }
                                    output.write(buffer, 0, read)

                                    val now = System.currentTimeMillis()
                                    val pct = currentPercent()
                                    if (now - lastReportedAtMs >= PROGRESS_INTERVAL_MS || (knownTotal > 0L && pct != lastPercent && pct % 2 == 0)) {
                                        lastReportedAtMs = now
                                        lastPercent = pct
                                        onProgress(
                                            ApkDownloadProgress(
                                                downloadedBytes = totalRead,
                                                totalBytes = knownTotal,
                                                percent = pct,
                                                buffering = false
                                            )
                                        )
                                    }
                                }
                                output.flush()
                            }
                        }

                        if (expectedRemaining != null && bytesThisAttempt < expectedRemaining) {
                            throw IOException("Connection closed early ($bytesThisAttempt/$expectedRemaining bytes)")
                        }
                        if (knownTotal > 0L && totalRead < knownTotal) {
                            throw IOException("Incomplete APK stream ($totalRead/$knownTotal bytes)")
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
                        urlMetaFile.delete()

                        onProgress(ApkDownloadProgress(totalRead, totalRead, 100, buffering = false))
                        return@withContext ApkDownloadResult.Success(finalApkFile, totalRead)
                    }
                } catch (e: CancellationException) {
                    throw e
                } catch (e: IOException) {
                    Log.w(TAG, "Transient network interruption at $totalRead bytes; buffering and retrying", e)
                    if (madeProgress) {
                        consecutiveFailures = 0
                    }
                    waitAndBuffer()
                }
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            tempFile.delete()
            urlMetaFile.delete()
            Log.e(TAG, "Unexpected error downloading APK", e)
            return@withContext ApkDownloadResult.Error("Could not download the update.")
        }
        @Suppress("UNREACHABLE_CODE")
        ApkDownloadResult.Error("Could not download the update.")
    }

    fun cleanupStaleFiles() {
        try {
            updatesDir.listFiles()?.forEach { file ->
                if (file.name.endsWith(".part") || file.name.endsWith(".part.url")) file.delete()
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
        private const val IO_BUFFER_BYTES = 128 * 1024
        private const val PROGRESS_INTERVAL_MS = 180L
        private const val BASE_RETRY_DELAY_MS = 400L
        private const val MAX_RETRY_DELAY_MS = 3000L
        private val CONTENT_RANGE_REGEX = Regex("^bytes\\s+(\\d+)-\\d+/(\\d+)$", RegexOption.IGNORE_CASE)

        private val ALLOWED_HOSTS = setOf(
            "github.com",
            "www.github.com",
            "objects.githubusercontent.com",
            "github-releases.githubusercontent.com",
            "release-assets.githubusercontent.com"
        )

        fun parseContentRange(header: String?): Pair<Long, Long>? {
            if (header.isNullOrBlank()) return null
            val match = CONTENT_RANGE_REGEX.matchEntire(header.trim()) ?: return null
            val start = match.groupValues[1].toLongOrNull() ?: return null
            val total = match.groupValues[2].toLongOrNull()?.takeIf { it > 0L } ?: return null
            return if (start in 0L until total) start to total else null
        }

        fun parseContentRangeTotal(header: String?): Long? = parseContentRange(header)?.second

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
                .connectTimeout(10, TimeUnit.SECONDS)
                .readTimeout(20, TimeUnit.SECONDS)
                .callTimeout(0, TimeUnit.MILLISECONDS)
                .retryOnConnectionFailure(true)
                .followRedirects(true)
                .followSslRedirects(true)
                .build()
    }
}
