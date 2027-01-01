package com.example.data

import android.content.Context
import android.util.Log
import androidx.core.util.AtomicFile
import java.io.File
import java.nio.charset.StandardCharsets
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class NativeBackupStore(
    context: Context,
    private val ioScope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
) {
    private val appContext = context.applicationContext
    private val backupDir = File(appContext.filesDir, BACKUP_DIR_NAME).apply { mkdirs() }
    private val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val memoryCache = ConcurrentHashMap<String, String>()

    init {
        // Preload small JSON blobs so synchronous WebView hydration is immediate.
        for (key in ALLOWED_KEYS) {
            val existing = readFromDisk(key)
            if (!existing.isNullOrEmpty()) {
                memoryCache[key] = existing
            }
        }
    }

    fun load(key: String): String {
        if (key !in ALLOWED_KEYS) {
            Log.w(TAG, "Rejected load for disallowed key: $key")
            return ""
        }
        return memoryCache[key].orEmpty()
    }

    fun save(key: String, json: String): Boolean {
        if (key !in ALLOWED_KEYS) {
            Log.w(TAG, "Rejected save for disallowed key: $key")
            return false
        }
        val bytes = json.toByteArray(StandardCharsets.UTF_8)
        if (bytes.size > MAX_PAYLOAD_BYTES) {
            Log.w(TAG, "Rejected oversized backup payload for key $key (${bytes.size} bytes)")
            return false
        }
        memoryCache[key] = json
        ioScope.launch {
            writeToDiskAtomic(key, bytes)
        }
        return true
    }

    fun saveSyncNow(key: String, json: String): Boolean {
        if (key !in ALLOWED_KEYS) return false
        val bytes = json.toByteArray(StandardCharsets.UTF_8)
        if (bytes.size > MAX_PAYLOAD_BYTES) return false
        memoryCache[key] = json
        return writeToDiskAtomic(key, bytes)
    }

    fun saveLastSyncAt(timestampMs: Long) {
        if (timestampMs > 0L) {
            prefs.edit().putLong(KEY_LAST_SYNC_AT, timestampMs).apply()
        }
    }

    fun getLastSyncAt(): Long = prefs.getLong(KEY_LAST_SYNC_AT, 0L)

    fun saveUpdateRepo(repo: String) {
        prefs.edit().putString(KEY_UPDATE_REPO, repo.trim()).apply()
    }

    fun getUpdateRepo(): String = prefs.getString(KEY_UPDATE_REPO, "").orEmpty()

    fun saveLastNotifiedVersion(version: String) {
        prefs.edit().putString(KEY_LAST_NOTIFIED_VERSION, version.trim()).apply()
    }

    fun getLastNotifiedVersion(): String =
        prefs.getString(KEY_LAST_NOTIFIED_VERSION, "").orEmpty()

    fun markNotificationPermissionAsked() {
        prefs.edit().putBoolean(KEY_NOTIF_PROMPT_ASKED, true).apply()
    }

    fun hasAskedNotificationPermission(): Boolean =
        prefs.getBoolean(KEY_NOTIF_PROMPT_ASKED, false)

    private fun fileFor(key: String): File = File(backupDir, "$key.json")

    private fun readFromDisk(key: String): String? {
        val file = fileFor(key)
        if (!file.exists()) return null
        return try {
            AtomicFile(file).readFully().toString(StandardCharsets.UTF_8)
        } catch (e: Exception) {
            Log.e(TAG, "Failed reading backup file for key $key", e)
            null
        }
    }

    private fun writeToDiskAtomic(key: String, bytes: ByteArray): Boolean {
        val atomicFile = AtomicFile(fileFor(key))
        var stream: java.io.FileOutputStream? = null
        return try {
            stream = atomicFile.startWrite()
            stream.write(bytes)
            atomicFile.finishWrite(stream)
            true
        } catch (e: Exception) {
            if (stream != null) {
                atomicFile.failWrite(stream)
            }
            Log.e(TAG, "Failed writing backup file for key $key", e)
            false
        }
    }

    companion object {
        private const val TAG = "NativeBackupStore"
        private const val BACKUP_DIR_NAME = "cooked_chess_backup"
        private const val PREFS_NAME = "cooked_chess_prefs"
        private const val KEY_LAST_SYNC_AT = "last_sync_at"
        private const val KEY_UPDATE_REPO = "update_repo"
        private const val KEY_LAST_NOTIFIED_VERSION = "last_notified_version"
        private const val KEY_NOTIF_PROMPT_ASKED = "notif_prompt_asked"
        private const val MAX_PAYLOAD_BYTES = 5 * 1024 * 1024
        val ALLOWED_KEYS = setOf("opts", "lab", "games")
    }
}
