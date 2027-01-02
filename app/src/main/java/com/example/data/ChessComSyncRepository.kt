package com.example.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.util.Log
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.CacheControl
import okhttp3.ConnectionSpec
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject

sealed interface SyncResult {
    data class Success(
        val statsJson: String,
        val archivesJsonArray: String,
        val syncedAtMs: Long
    ) : SyncResult

    data class Error(val message: String) : SyncResult
}

class ChessComSyncRepository(
    context: Context? = null,
    private val httpClient: OkHttpClient = defaultClient(),
    private val baseUrl: String = CHESS_COM_BASE_URL,
    private val allowedHost: String = CHESS_COM_HOST,
    private val isOnlineCheck: () -> Boolean = { context?.let(::hasActiveNetwork) ?: true },
    private val clockMs: () -> Long = { System.currentTimeMillis() }
) {
    suspend fun sync(
        rawUsername: String,
        lastSyncAtMs: Long,
        onProgress: (String) -> Unit = {}
    ): SyncResult = withContext(Dispatchers.IO) {
        val username = rawUsername.trim().lowercase(Locale.ROOT)
        if (!USERNAME_REGEX.matches(username)) {
            return@withContext SyncResult.Error(
                "Enter a valid Chess.com username in Settings."
            )
        }
        if (!isOnlineCheck()) {
            return@withContext SyncResult.Error(
                "You are offline. Connect to the internet and tap Sync now."
            )
        }

        val playerBase = "$baseUrl/pub/player/${Uri.encode(username)}"
        try {
            onProgress("Syncing stats...")
            val statsJson = fetchJson("$playerBase/stats")

            onProgress("Checking monthly archives...")
            val archivesBody = fetchJson("$playerBase/games/archives")
            val archivesArray = JSONObject(archivesBody).optJSONArray("archives") ?: JSONArray()
            val allArchives = buildList {
                for (index in 0 until archivesArray.length()) {
                    val url = archivesArray.optString(index)
                    if (isAllowedArchiveUrl(url)) {
                        add(url)
                    }
                }
            }

            val nowMs = clockMs()
            val listedArchives = selectArchiveUrls(allArchives, lastSyncAtMs, nowMs)
            val currentMonthUrl = "$playerBase/games/${formatYearMonthUtc(nowMs)}"
            val listedSet = listedArchives.toSet()
            val targetArchives = buildList {
                addAll(listedArchives)
                if (currentMonthUrl !in listedSet && isAllowedArchiveUrl(currentMonthUrl)) {
                    add(currentMonthUrl)
                }
            }
            val collectedGames = JSONArray()

            targetArchives.forEachIndexed { idx, archiveUrl ->
                onProgress("Syncing month ${idx + 1} of ${targetArchives.size}...")
                val isSpeculativeCurrentMonth = archiveUrl == currentMonthUrl && archiveUrl !in listedSet
                try {
                    collectedGames.put(fetchJson(archiveUrl))
                } catch (e: HttpStatusException) {
                    if (isSpeculativeCurrentMonth && e.code == 404) {
                        Log.d(TAG, "Current month archive not created yet: $archiveUrl")
                    } else {
                        throw e
                    }
                }
            }

            SyncResult.Success(
                statsJson = statsJson,
                archivesJsonArray = collectedGames.toString(),
                syncedAtMs = nowMs
            )
        } catch (e: CancellationException) {
            throw e
        } catch (e: HttpStatusException) {
            Log.w(TAG, "Chess.com HTTP error ${e.code}")
            val message = when (e.code) {
                404 -> "Chess.com user '$username' was not found. Check Settings."
                429 -> "Chess.com rate limited this request. Wait a minute and try again."
                in 500..599 -> "Chess.com servers are busy right now (HTTP ${e.code}). Try again soon."
                else -> "Chess.com sync failed (HTTP ${e.code})."
            }
            SyncResult.Error(message)
        } catch (e: UnknownHostException) {
            Log.w(TAG, "Offline host lookup failure during Chess.com sync", e)
            SyncResult.Error("Cannot reach Chess.com. Check your internet connection.")
        } catch (e: SocketTimeoutException) {
            Log.w(TAG, "Timeout during Chess.com sync", e)
            SyncResult.Error("Chess.com took too long to respond. Try again.")
        } catch (e: IOException) {
            Log.w(TAG, "Network error during Chess.com sync", e)
            SyncResult.Error("Network error while syncing with Chess.com. Try again.")
        } catch (e: Exception) {
            Log.e(TAG, "Unexpected error during Chess.com sync", e)
            SyncResult.Error("Could not parse Chess.com data. Paste your games page or try again.")
        }
    }

    private fun fetchJson(url: String): String {
        val request = Request.Builder()
            .url(url)
            .cacheControl(CacheControl.FORCE_NETWORK)
            .header("User-Agent", USER_AGENT)
            .header("Accept", "application/json")
            .header("Cache-Control", "no-cache, no-store, max-age=0")
            .header("Pragma", "no-cache")
            .get()
            .build()

        httpClient.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code)
            }
            val body = response.body?.string()
                ?: throw IOException("Empty response body")
            if (body.length > MAX_RESPONSE_CHARS) {
                throw IOException("Response payload too large")
            }
            return body
        }
    }

    private fun isAllowedArchiveUrl(url: String): Boolean {
        val parsed = Uri.parse(url)
        val scheme = parsed.scheme?.lowercase(Locale.ROOT)
        val host = parsed.host?.lowercase(Locale.ROOT)
        val path = parsed.path.orEmpty()
        val expectedScheme = if (allowedHost == "127.0.0.1" || allowedHost == "localhost") "http" else "https"
        return scheme == expectedScheme &&
            host == allowedHost.lowercase(Locale.ROOT) &&
            path.startsWith("/pub/player/")
    }

    private class HttpStatusException(val code: Int) : IOException("HTTP $code")

    companion object {
        private const val TAG = "ChessComSyncRepo"
        const val CHESS_COM_HOST = "api.chess.com"
        const val CHESS_COM_BASE_URL = "https://api.chess.com"
        const val USER_AGENT = "CookedChessLab/1.0 (Android; contact: silentzy97@gmail.com)"
        private const val MAX_RESPONSE_CHARS = 8 * 1024 * 1024
        private const val INCREMENTAL_OVERLAP_MS = 40L * 24L * 60L * 60L * 1000L
        private const val INITIAL_SYNC_MONTHS = 6
        private val USERNAME_REGEX = Regex("^[a-z0-9_-]{2,40}$")
        private val ARCHIVE_YM_REGEX = Regex("/(\\d{4}/\\d{2})$")

        fun selectArchiveUrls(
            allArchives: List<String>,
            lastSyncAtMs: Long,
            nowMs: Long
        ): List<String> {
            val cutoffYm = if (lastSyncAtMs > 0L) {
                formatYearMonthUtc(lastSyncAtMs - INCREMENTAL_OVERLAP_MS)
            } else {
                val cal = Calendar.getInstance(TimeZone.getTimeZone("UTC"))
                cal.timeInMillis = nowMs
                cal.set(Calendar.DAY_OF_MONTH, 1)
                cal.add(Calendar.MONTH, -(INITIAL_SYNC_MONTHS - 1))
                formatYearMonthUtc(cal.timeInMillis)
            }
            return allArchives.filter { url ->
                val match = ARCHIVE_YM_REGEX.find(url)?.groupValues?.get(1) ?: return@filter false
                match >= cutoffYm
            }
        }

        fun formatYearMonthUtc(timestampMs: Long): String {
            val formatter = SimpleDateFormat("yyyy/MM", Locale.US)
            formatter.timeZone = TimeZone.getTimeZone("UTC")
            return formatter.format(Date(timestampMs))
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
                .connectTimeout(10, TimeUnit.SECONDS)
                .readTimeout(20, TimeUnit.SECONDS)
                .writeTimeout(15, TimeUnit.SECONDS)
                .callTimeout(60, TimeUnit.SECONDS)
                .followRedirects(true)
                .followSslRedirects(true)
                .build()
    }
}
