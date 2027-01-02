package com.example.bridge

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.example.BuildConfig
import com.example.data.AiResult
import com.example.data.AppUpdateChecker
import com.example.data.ChessComSyncRepository
import com.example.data.GeminiCoachService
import com.example.data.ApkDownloadResult
import com.example.data.InAppApkDownloader
import com.example.data.NativeBackupStore
import com.example.data.SyncResult
import com.example.data.UpdateCheckResult
import com.example.data.UpdateNotificationHelper
import java.lang.ref.WeakReference
import java.util.concurrent.atomic.AtomicReference
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONObject

class CookedChessBridge(
    context: Context,
    private val backupStore: NativeBackupStore,
    private val syncRepo: ChessComSyncRepository,
    private val geminiService: GeminiCoachService,
    private val updateChecker: AppUpdateChecker,
    private val updateNotificationHelper: UpdateNotificationHelper,
    private val apkDownloader: InAppApkDownloader = InAppApkDownloader(context),
    private val onActiveTabChanged: (String) -> Unit,
    private val onOverlayChanged: (Boolean) -> Unit = {}
) {
    private val appContext = context.applicationContext
    private val mainHandler = Handler(Looper.getMainLooper())
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var webViewRef: WeakReference<WebView>? = null
    private var isPageReady = false
    private val pendingSharedPayload = AtomicReference<String?>(null)
    private var syncJob: Job? = null
    private var aiJob: Job? = null
    private var updateJob: Job? = null
    private var downloadJob: Job? = null

    fun attachWebView(webView: WebView) {
        webViewRef = WeakReference(webView)
    }

    fun markPageReady() {
        isPageReady = true
        val payload = pendingSharedPayload.getAndSet(null)
        if (!payload.isNullOrEmpty()) {
            evalJs("window.__cookedIncomingPgn?.(${JSONObject.quote(payload)});")
        }
    }

    fun queueSharedPgn(payloadJson: String) {
        if (payloadJson.isBlank()) return
        if (isPageReady && webViewRef?.get() != null) {
            evalJs("window.__cookedIncomingPgn?.(${JSONObject.quote(payloadJson)});")
        } else {
            pendingSharedPayload.set(payloadJson)
        }
    }

    fun notifyAppResumed() {
        if (isPageReady && webViewRef?.get() != null) {
            evalJs("window.__cookedAppResumed?.();")
        }
    }

    fun notifyInstallPermissionChanged() {
        val allowed = apkDownloader.canRequestPackageInstalls()
        evalJs("window.__cookedInstallPermChanged?.($allowed);")
    }

    fun detach() {
        webViewRef = null
        syncJob?.cancel()
        aiJob?.cancel()
        updateJob?.cancel()
        downloadJob?.cancel()
        scope.cancel()
    }

    @JavascriptInterface
    fun loadStore(key: String): String = backupStore.load(key)

    @JavascriptInterface
    fun saveStore(key: String, json: String) {
        backupStore.save(key, json)
    }

    @JavascriptInterface
    fun consumePendingSharedPgn(): String = pendingSharedPayload.getAndSet(null).orEmpty()

    @JavascriptInterface
    fun onTabChanged(tab: String) {
        if (tab in ALLOWED_TABS) {
            mainHandler.post { onActiveTabChanged(tab) }
        }
    }

    @JavascriptInterface
    fun onOverlayStateChanged(open: Boolean) {
        mainHandler.post { onOverlayChanged(open) }
    }

    @JavascriptInterface
    fun haptic(kind: String) {
        if (kind !in ALLOWED_HAPTICS) return
        try {
            val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                appContext.getSystemService(VibratorManager::class.java)?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                appContext.getSystemService(Vibrator::class.java)
            } ?: return
            if (!vibrator.hasVibrator()) return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val effect = when (kind) {
                    "select" -> VibrationEffect.createOneShot(10L, 45)
                    "move" -> VibrationEffect.createOneShot(16L, 80)
                    "capture" -> VibrationEffect.createOneShot(26L, 145)
                    "check" -> VibrationEffect.createWaveform(longArrayOf(0, 22, 42, 28), intArrayOf(0, 150, 0, 180), -1)
                    "solve" -> VibrationEffect.createWaveform(longArrayOf(0, 18, 45, 32), intArrayOf(0, 120, 0, 190), -1)
                    "error" -> VibrationEffect.createWaveform(longArrayOf(0, 34, 40, 34), intArrayOf(0, 165, 0, 165), -1)
                    else -> VibrationEffect.createOneShot(22L, 110)
                }
                vibrator.vibrate(effect)
            } else {
                val ms = when (kind) {
                    "select" -> 10L
                    "capture" -> 26L
                    "check", "solve", "error" -> 36L
                    else -> 16L
                }
                @Suppress("DEPRECATION")
                vibrator.vibrate(ms)
            }
        } catch (e: Exception) {
            Log.w(TAG, "Haptic feedback unavailable", e)
        }
    }

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun getUpdateRepo(): String {
        val saved = backupStore.getUpdateRepo()
        if (saved.isNotBlank()) return saved
        return BuildConfig.UPDATE_REPO.ifBlank { AppUpdateChecker.DEFAULT_REPO }
    }

    @JavascriptInterface
    fun setUpdateRepo(repo: String): Boolean {
        val trimmed = repo.trim()
        if (trimmed.isEmpty()) {
            backupStore.saveUpdateRepo("")
            return true
        }
        if (!AppUpdateChecker.isValidRepo(trimmed)) {
            return false
        }
        backupStore.saveUpdateRepo(trimmed)
        return true
    }

    @JavascriptInterface
    fun openReleaseUrl(url: String): Boolean {
        if (!AppUpdateChecker.isAllowedReleaseUrl(url)) {
            Log.w(TAG, "Blocked unsafe release URL")
            return false
        }
        return try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addCategory(Intent.CATEGORY_BROWSABLE)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            appContext.startActivity(intent)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed opening release URL", e)
            false
        }
    }

    @JavascriptInterface
    fun canInstallPackages(): Boolean = apkDownloader.canRequestPackageInstalls()

    @JavascriptInterface
    fun openInstallPermissionSettings(): Boolean = apkDownloader.openInstallPermissionSettings()

    @JavascriptInterface
    fun installDownloadedApk(): Boolean {
        if (!apkDownloader.canRequestPackageInstalls()) {
            return apkDownloader.openInstallPermissionSettings()
        }
        val apk = apkDownloader.getDownloadedApk() ?: return false
        return apkDownloader.launchInstaller(apk)
    }

    @JavascriptInterface
    fun cancelUpdateDownload() {
        mainHandler.post {
            downloadJob?.cancel()
            downloadJob = null
            apkDownloader.cleanupStaleFiles()
            sendDownloadEvent(
                JSONObject().apply {
                    put("state", "cancelled")
                    put("percent", 0)
                    put("message", "Download cancelled.")
                }
            )
        }
    }

    @JavascriptInterface
    fun downloadUpdateApk(url: String, expectedSizeBytes: Double) {
        if (!InAppApkDownloader.isAllowedDownloadUrl(url)) {
            sendDownloadEvent(
                JSONObject().apply {
                    put("state", "error")
                    put("message", "Download link failed security validation.")
                }
            )
            return
        }
        val safeExpectedSize = if (expectedSizeBytes.isFinite() && expectedSizeBytes > 0.0) {
            expectedSizeBytes.toLong()
        } else {
            0L
        }
        mainHandler.post {
            downloadJob?.cancel()
            sendDownloadEvent(
                JSONObject().apply {
                    put("state", "downloading")
                    put("percent", 0)
                    put("downloadedBytes", 0L)
                    put("totalBytes", safeExpectedSize)
                    put("message", "Starting download...")
                }
            )
            downloadJob = scope.launch {
                val result = apkDownloader.downloadApk(
                    rawUrl = url,
                    expectedTotalBytes = safeExpectedSize,
                    onProgress = { progress ->
                        sendDownloadEvent(
                            JSONObject().apply {
                                put("state", "downloading")
                                put("buffering", progress.buffering)
                                put("percent", progress.percent)
                                put("downloadedBytes", progress.downloadedBytes)
                                put("totalBytes", progress.totalBytes)
                                put("message", if (progress.buffering) "Reconnecting..." else "Downloading update...")
                            }
                        )
                    }
                )
                downloadJob = null
                when (result) {
                    is ApkDownloadResult.Success -> {
                        val canInstall = apkDownloader.canRequestPackageInstalls()
                        sendDownloadEvent(
                            JSONObject().apply {
                                put("state", if (canInstall) "completed" else "needs_permission")
                                put("percent", 100)
                                put("downloadedBytes", result.bytesWritten)
                                put("totalBytes", result.bytesWritten)
                                put(
                                    "message",
                                    if (canInstall) {
                                        "Download complete. Ready to install."
                                    } else {
                                        "Download complete. Enable \"Install unknown apps\" for Cooked Chess Lab to finish installing."
                                    }
                                )
                            }
                        )
                        if (canInstall) {
                            apkDownloader.launchInstaller(result.apkFile)
                        }
                    }
                    is ApkDownloadResult.Error -> {
                        sendDownloadEvent(
                            JSONObject().apply {
                                put("state", "error")
                                put("percent", 0)
                                put("message", result.message)
                            }
                        )
                    }
                }
            }
        }
    }

    private fun sendDownloadEvent(payload: JSONObject) {
        evalJs("window.__cookedDownloadProgress?.(${JSONObject.quote(payload.toString())});")
    }

    @JavascriptInterface
    fun checkForUpdate(silent: Boolean) {
        val repo = getUpdateRepo()
        if (repo.isBlank()) {
            if (!silent) {
                val payload = JSONObject().apply {
                    put("status", "error")
                    put("message", "Set your GitHub repo (owner/repo) above to check for updates.")
                    put("silent", false)
                }
                evalJs("window.__cookedUpdateResult?.(${JSONObject.quote(payload.toString())});")
            }
            return
        }
        mainHandler.post {
            updateJob?.cancel()
            updateJob = scope.launch {
                val result = updateChecker.checkLatestRelease(
                    rawRepo = repo,
                    currentVersion = BuildConfig.VERSION_NAME
                )
                when (result) {
                    is UpdateCheckResult.UpdateAvailable -> {
                        updateNotificationHelper.notifyIfNewUpdate(result)
                        val msg = "Version ${result.latestVersion} is available (installed: ${result.currentVersion})."
                        val payload = JSONObject().apply {
                            put("status", "available")
                            put("message", msg)
                            put("version", result.latestVersion)
                            put("currentVersion", result.currentVersion)
                            put("url", result.releaseUrl)
                            put("notes", result.releaseNotes)
                            put("apkUrl", result.apkDownloadUrl)
                            put("apkName", result.apkFileName)
                            put("apkSizeBytes", result.apkSizeBytes)
                            put("publishedAt", result.publishedAt)
                            put("repo", repo)
                            put("silent", silent)
                        }
                        evalJs("window.__cookedUpdateResult?.(${JSONObject.quote(payload.toString())});")
                    }
                    is UpdateCheckResult.UpToDate -> {
                        if (!silent) {
                            val msg = "You are up to date (version ${result.currentVersion})."
                            val payload = JSONObject().apply {
                                put("status", "up_to_date")
                                put("message", msg)
                                put("version", result.latestVersion)
                                put("currentVersion", result.currentVersion)
                                put("repo", repo)
                                put("silent", false)
                            }
                            evalJs("window.__cookedUpdateResult?.(${JSONObject.quote(payload.toString())});")
                        }
                    }
                    is UpdateCheckResult.Error -> {
                        if (!silent) {
                            val payload = JSONObject().apply {
                                put("status", "error")
                                put("message", result.message)
                                put("repo", repo)
                                put("silent", false)
                            }
                            evalJs("window.__cookedUpdateResult?.(${JSONObject.quote(payload.toString())});")
                        }
                    }
                }
            }
        }
    }

    @JavascriptInterface
    fun copyText(text: String): Boolean {
        return try {
            val clipboard = appContext.getSystemService(ClipboardManager::class.java) ?: return false
            val clip = ClipData.newPlainText("Cooked Chess Lab Backup", text)
            clipboard.setPrimaryClip(clip)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Clipboard copy failed", e)
            false
        }
    }

    @JavascriptInterface
    fun readClipboard(): String {
        return try {
            val clipboard = appContext.getSystemService(ClipboardManager::class.java) ?: return ""
            val clip = clipboard.primaryClip ?: return ""
            if (clip.itemCount == 0) return ""
            clip.getItemAt(0).coerceToText(appContext)?.toString().orEmpty()
        } catch (e: Exception) {
            Log.e(TAG, "Clipboard read failed", e)
            ""
        }
    }

    @JavascriptInterface
    fun syncChessCom(username: String, lastSyncAtMs: Double) {
        // Explicit 0 requests a full monthly archive sync; positive timestamps run incremental sync.
        val safeLastSync = if (lastSyncAtMs.isFinite() && lastSyncAtMs >= 0.0) {
            lastSyncAtMs.toLong()
        } else {
            backupStore.getLastSyncAt()
        }
        mainHandler.post {
            syncJob?.cancel()
            syncJob = scope.launch {
                val result = syncRepo.sync(
                    rawUsername = username,
                    lastSyncAtMs = safeLastSync,
                    onProgress = { status ->
                        evalJs("window.__cookedSyncProgress?.(${JSONObject.quote(status)});")
                    }
                )
                when (result) {
                    is SyncResult.Success -> {
                        backupStore.saveLastSyncAt(result.syncedAtMs)
                        val statsArg = JSONObject.quote(result.statsJson)
                        val archivesArg = JSONObject.quote(result.archivesJsonArray)
                        evalJs(
                            "window.__cookedSyncSuccess?.($statsArg, $archivesArg, ${result.syncedAtMs});"
                        )
                    }
                    is SyncResult.Error -> {
                        evalJs("window.__cookedSyncError?.(${JSONObject.quote(result.message)});")
                    }
                }
            }
        }
    }

    @JavascriptInterface
    fun askGemini(reqId: String, prompt: String) {
        if (!REQ_ID_REGEX.matches(reqId)) {
            Log.w(TAG, "Rejected malformed Gemini request ID")
            return
        }
        mainHandler.post {
            aiJob?.cancel()
            aiJob = scope.launch {
                val quotedId = JSONObject.quote(reqId)
                val result = geminiService.streamAnalysis(
                    rawPrompt = prompt,
                    onChunk = { accumulated ->
                        evalJs("window.__cookedAiChunk?.($quotedId, ${JSONObject.quote(accumulated)});")
                    }
                )
                when (result) {
                    is AiResult.Success -> {
                        evalJs("window.__cookedAiDone?.($quotedId, ${JSONObject.quote(result.text)});")
                    }
                    is AiResult.Error -> {
                        evalJs("window.__cookedAiError?.($quotedId, ${JSONObject.quote(result.message)});")
                    }
                }
            }
        }
    }

    private fun evalJs(script: String) {
        mainHandler.post {
            val view = webViewRef?.get() ?: return@post
            view.evaluateJavascript(script, null)
        }
    }

    companion object {
        private const val TAG = "CookedChessBridge"
        const val JS_INTERFACE_NAME = "CookedChessBridge"
        private val ALLOWED_TABS = setOf("openings", "roast", "twin", "wrapped", "set")
        private val ALLOWED_HAPTICS = setOf("select", "move", "capture", "check", "solve", "error", "end")
        private val REQ_ID_REGEX = Regex("^ai_[0-9]{1,9}$")
    }
}
