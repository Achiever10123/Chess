package com.example.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.core.content.IntentCompat
import java.io.ByteArrayOutputStream
import java.nio.charset.StandardCharsets

sealed interface SharedPgnResult {
    data class PgnText(val pgn: String) : SharedPgnResult
    data class ChessComLink(val url: String, val gameId: String) : SharedPgnResult
    data class RawText(val text: String) : SharedPgnResult
}

object SharedPgnExtractor {
    private const val TAG = "SharedPgnExtractor"
    const val MAX_SHARED_BYTES = 128 * 1024
    const val MAX_SHARED_CHARS = 24_000

    private val PGN_HEADER_REGEX = Regex("""(?m)^\[[A-Za-z0-9_]+\s+"[^"]*"\]""")
    private val MOVE_LIST_REGEX = Regex("""(?:^|\s)1\.{1,3}\s*[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?""")
    private val CHESS_COM_GAME_URL_REGEX =
        Regex("""https?://(?:www\.)?chess\.com/(?:(?:game/(?:live|daily))|(?:(?:live|daily)/game))/(\d+)""", RegexOption.IGNORE_CASE)

    fun extract(context: Context, intent: Intent?): SharedPgnResult? {
        if (intent == null) return null
        val action = intent.action ?: return null
        if (action != Intent.ACTION_SEND && action != Intent.ACTION_VIEW) return null

        val rawText = when (action) {
            Intent.ACTION_SEND -> extractFromSendIntent(context, intent)
            Intent.ACTION_VIEW -> extractFromContentUri(context, intent.data)
            else -> null
        } ?: return null

        return classify(rawText)
    }

    fun classify(rawInput: String): SharedPgnResult? {
        val trimmed = rawInput.trim().take(MAX_SHARED_CHARS)
        if (trimmed.isEmpty()) return null

        val pgnCandidate = extractPgnSegment(trimmed)
        if (pgnCandidate != null) {
            return SharedPgnResult.PgnText(pgnCandidate)
        }

        val urlMatch = CHESS_COM_GAME_URL_REGEX.find(trimmed)
        if (urlMatch != null) {
            return SharedPgnResult.ChessComLink(
                url = urlMatch.value,
                gameId = urlMatch.groupValues[1]
            )
        }

        return SharedPgnResult.RawText(trimmed)
    }

    private fun extractPgnSegment(text: String): String? {
        val normalized = text.replace("\r\n", "\n").replace('\r', '\n').trim()
        if (PGN_HEADER_REGEX.containsMatchIn(normalized)) {
            val firstHeaderIdx = PGN_HEADER_REGEX.find(normalized)?.range?.first ?: 0
            return normalized.substring(firstHeaderIdx).trim().takeIf { it.isNotEmpty() }
        }
        val moveMatch = MOVE_LIST_REGEX.find(normalized)
        if (moveMatch != null) {
            val startIdx = normalized.indexOf("1.", startIndex = moveMatch.range.first).takeIf { it >= 0 }
                ?: moveMatch.range.first
            return normalized.substring(startIdx).trim().takeIf { it.isNotEmpty() }
        }
        return null
    }

    private fun extractFromSendIntent(context: Context, intent: Intent): String? {
        val extraText = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()
        if (!extraText.isNullOrBlank()) {
            return extraText
        }

        val clip = intent.clipData
        if (clip != null && clip.itemCount > 0) {
            val item = clip.getItemAt(0)
            val clipText = item.text?.toString()
            if (!clipText.isNullOrBlank()) {
                return clipText
            }
            val clipUri = item.uri
            if (clipUri != null) {
                val uriText = extractFromContentUri(context, clipUri)
                if (!uriText.isNullOrBlank()) return uriText
            }
        }

        val streamUri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)
        return extractFromContentUri(context, streamUri)
    }

    private fun extractFromContentUri(context: Context, uri: Uri?): String? {
        if (uri == null) return null
        if (!uri.scheme.equals("content", ignoreCase = true)) {
            Log.w(TAG, "Ignored non-content URI scheme: ${uri.scheme}")
            return null
        }
        return try {
            context.contentResolver.openInputStream(uri)?.use { input ->
                val out = ByteArrayOutputStream()
                val buffer = ByteArray(4096)
                var totalRead = 0
                while (totalRead < MAX_SHARED_BYTES) {
                    val toRead = minOf(buffer.size, MAX_SHARED_BYTES - totalRead)
                    val read = input.read(buffer, 0, toRead)
                    if (read <= 0) break
                    out.write(buffer, 0, read)
                    totalRead += read
                }
                out.toByteArray().toString(StandardCharsets.UTF_8)
            }
        } catch (e: Exception) {
            Log.w(TAG, "Failed reading shared PGN content URI", e)
            null
        }
    }

    fun toBridgePayload(result: SharedPgnResult): String {
        return org.json.JSONObject().apply {
            when (result) {
                is SharedPgnResult.PgnText -> {
                    put("kind", "pgn")
                    put("text", result.pgn)
                }
                is SharedPgnResult.ChessComLink -> {
                    put("kind", "link")
                    put("url", result.url)
                    put("gameId", result.gameId)
                }
                is SharedPgnResult.RawText -> {
                    put("kind", "text")
                    put("text", result.text)
                }
            }
        }.toString()
    }
}
