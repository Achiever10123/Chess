package com.example.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.util.Log
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.Locale
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.ConnectionSpec
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject

sealed interface UpdateCheckResult {
    data class UpdateAvailable(
        val currentVersion: String,
        val latestVersion: String,
        val releaseUrl: String,
        val releaseNotes: String,
        val apkDownloadUrl: String = "",
        val apkFileName: String = "",
        val apkSizeBytes: Long = 0L,
        val publishedAt: String = ""
    ) : UpdateCheckResult

    data class UpToDate(
        val currentVersion: String,
        val latestVersion: String
    ) : UpdateCheckResult

    data class Error(val message: String) : UpdateCheckResult
}

class AppUpdateChecker(
    context: Context? = null,
    private val httpClient: OkHttpClient = defaultClient(),
    private val apiBaseUrl: String = GITHUB_API_BASE,
    private val isOnlineCheck: () -> Boolean = { context?.let(::hasActiveNetwork) ?: true }
) {
    suspend fun checkLatestRelease(
        rawRepo: String,
        currentVersion: String
    ): UpdateCheckResult = withContext(Dispatchers.IO) {
        val repo = rawRepo.trim()
        if (!REPO_REGEX.matches(repo)) {
            return@withContext UpdateCheckResult.Error(
                "Set your GitHub repo (owner/repo) in Settings to check for updates."
            )
        }
        if (!isOnlineCheck()) {
            return@withContext UpdateCheckResult.Error(
                "You are offline. Connect to the internet to check for updates."
            )
        }

        val url = "$apiBaseUrl/repos/$repo/releases/latest"
        try {
            val request = Request.Builder()
                .url(url)
                .header("User-Agent", USER_AGENT)
                .header("Accept", "application/vnd.github+json")
                .get()
                .build()

            val body = httpClient.newCall(request).execute().use { response ->
                when (response.code) {
                    in 200..299 -> response.body?.string()
                        ?: throw IOException("Empty update response")
                    404 -> return@withContext UpdateCheckResult.Error(
                        "No published GitHub release found for $repo."
                    )
                    403, 429 -> return@withContext UpdateCheckResult.Error(
                        "GitHub rate limit reached. Try checking again later."
                    )
                    else -> return@withContext UpdateCheckResult.Error(
                        "Could not check updates (HTTP ${response.code})."
                    )
                }
            }

            if (body.length > MAX_RESPONSE_CHARS) {
                return@withContext UpdateCheckResult.Error("Update response was unexpectedly large.")
            }

            val json = JSONObject(body)
            val tagName = json.optString("tag_name").trim()
            if (tagName.isEmpty()) {
                return@withContext UpdateCheckResult.Error("Latest release is missing a version tag.")
            }
            val htmlUrl = json.optString("html_url").trim()
            if (!isAllowedReleaseUrl(htmlUrl)) {
                return@withContext UpdateCheckResult.Error("Latest release link failed security validation.")
            }
            val notes = json.optString("body")
                .trim()
                .replace("\r\n", "\n")
                .take(MAX_NOTES_CHARS)
            val publishedAt = json.optString("published_at")
                .trim()
                .take(10)
                .takeIf { ISO_DATE_REGEX.matches(it) }
                .orEmpty()

            var apkUrl = ""
            var apkName = ""
            var apkSize = 0L
            val assets = json.optJSONArray("assets")
            if (assets != null) {
                for (i in 0 until assets.length()) {
                    val asset = assets.optJSONObject(i) ?: continue
                    val name = asset.optString("name").trim()
                    val dlUrl = asset.optString("browser_download_url").trim()
                    if (name.lowercase(Locale.ROOT).endsWith(".apk") && isAllowedReleaseUrl(dlUrl)) {
                        apkUrl = dlUrl
                        apkName = name.take(120)
                        apkSize = asset.optLong("size", 0L).coerceAtLeast(0L)
                        break
                    }
                }
            }

            if (isNewerVersion(tagName, currentVersion)) {
                UpdateCheckResult.UpdateAvailable(
                    currentVersion = currentVersion,
                    latestVersion = tagName,
                    releaseUrl = htmlUrl,
                    releaseNotes = notes,
                    apkDownloadUrl = apkUrl,
                    apkFileName = apkName,
                    apkSizeBytes = apkSize,
                    publishedAt = publishedAt
                )
            } else {
                UpdateCheckResult.UpToDate(
                    currentVersion = currentVersion,
                    latestVersion = tagName
                )
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: UnknownHostException) {
            Log.w(TAG, "Offline host lookup failure checking updates", e)
            UpdateCheckResult.Error("Cannot reach GitHub. Check your internet connection.")
        } catch (e: SocketTimeoutException) {
            Log.w(TAG, "Timeout checking updates", e)
            UpdateCheckResult.Error("Update check timed out. Try again.")
        } catch (e: IOException) {
            Log.w(TAG, "Network error checking updates", e)
            UpdateCheckResult.Error("Network error while checking for updates.")
        } catch (e: Exception) {
            Log.e(TAG, "Unexpected error checking updates", e)
            UpdateCheckResult.Error("Could not read update info.")
        }
    }

    companion object {
        private const val TAG = "AppUpdateChecker"
        private const val GITHUB_API_BASE = "https://api.github.com"
        private const val GITHUB_HOST = "github.com"
        private const val USER_AGENT = "CookedChessLab/1.0 (Android; contact: silentzy97@gmail.com)"
        const val DEFAULT_REPO = "Achiever10123/Chess"
        private const val MAX_RESPONSE_CHARS = 512 * 1024
        private const val MAX_NOTES_CHARS = 640
        val REPO_REGEX = Regex("^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
        private val VERSION_PART_REGEX = Regex("\\d+")
        private val ISO_DATE_REGEX = Regex("^\\d{4}-\\d{2}-\\d{2}$")

        fun isValidRepo(repo: String): Boolean = REPO_REGEX.matches(repo.trim())

        fun isAllowedReleaseUrl(url: String): Boolean {
            if (url.isBlank()) return false
            val parsed = Uri.parse(url)
            val scheme = parsed.scheme?.lowercase(Locale.ROOT)
            val host = parsed.host?.lowercase(Locale.ROOT)
            return scheme == "https" && (host == GITHUB_HOST || host == "www.$GITHUB_HOST")
        }

        fun isNewerVersion(remoteTag: String, currentVersion: String): Boolean {
            val remoteParts = parseVersionParts(remoteTag)
            val currentParts = parseVersionParts(currentVersion)
            if (remoteParts.isEmpty()) return false
            val count = maxOf(remoteParts.size, currentParts.size)
            for (i in 0 until count) {
                val r = remoteParts.getOrElse(i) { 0 }
                val c = currentParts.getOrElse(i) { 0 }
                if (r != c) return r > c
            }
            return false
        }

        private fun parseVersionParts(raw: String): List<Int> {
            val cleaned = raw.trim().removePrefix("v").removePrefix("V")
            val main = cleaned.substringBefore('-').substringBefore('+')
            return VERSION_PART_REGEX.findAll(main)
                .mapNotNull { it.value.toIntOrNull() }
                .toList()
        }

        private fun hasActiveNetwork(context: Context): Boolean {
            val cm = context.getSystemService(ConnectivityManager::class.java) ?: return false
            val network = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(network) ?: return false
            return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
        }

        private fun defaultClient(): OkHttpClient =
            OkHttpClient.Builder()
                .connectionSpecs(listOf(ConnectionSpec.MODERN_TLS, ConnectionSpec.COMPATIBLE_TLS))
                .connectTimeout(8, TimeUnit.SECONDS)
                .readTimeout(12, TimeUnit.SECONDS)
                .callTimeout(20, TimeUnit.SECONDS)
                .followRedirects(true)
                .followSslRedirects(true)
                .build()
    }
}
