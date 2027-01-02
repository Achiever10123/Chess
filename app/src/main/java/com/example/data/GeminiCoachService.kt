package com.example.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Log
import com.example.AppCheckState
import com.example.BuildConfig
import com.example.ensureFirebaseInitialized
import com.example.lastAppCheckError
import com.example.lastAppCheckState
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout

sealed interface AiResult {
    data class Success(val text: String) : AiResult
    data class Error(val message: String) : AiResult
}

class GeminiCoachService(
    context: Context? = null,
    private val isOnlineCheck: () -> Boolean = { context?.let(::hasActiveNetwork) ?: true },
    private val isFirebaseReadyCheck: () -> Boolean = {
        val appContext = context?.applicationContext
        if (appContext == null) true else ensureFirebaseInitialized(appContext)
    }
) {
    private fun createModel(modelName: String, level: ThinkingLevel): GenerativeModel =
        Firebase.ai.generativeModel(
            modelName = modelName,
            generationConfig = generationConfig {
                thinkingConfig = thinkingConfig {
                    thinkingLevel = level
                }
            }
        )

    private val primaryModel by lazy {
        // gemini-4-hydrogen defaults to HIGH and rejects MINIMAL with HTTP 400.
        createModel(modelName = "gemini-4-hydrogen", level = ThinkingLevel.LOW)
    }

    private val fallbackModel by lazy {
        createModel(modelName = "gemini-3.5-flash-lite", level = ThinkingLevel.MINIMAL)
    }

    suspend fun streamAnalysis(
        rawPrompt: String,
        onChunk: (String) -> Unit
    ): AiResult {
        val prompt = rawPrompt.trim().take(MAX_PROMPT_CHARS)
        if (prompt.isEmpty()) {
            return AiResult.Error("Nothing to analyze yet.")
        }
        if (!isOnlineCheck()) {
            return AiResult.Error("You are offline. Connect to the internet to use Gemini.")
        }
        if (!isFirebaseReadyCheck()) {
            return AiResult.Error(MISSING_FIREBASE_CONFIG_MESSAGE)
        }

        return try {
            val fullText = runWithFallback { model ->
                val accumulated = StringBuilder()
                model.generateContentStream(prompt).collect { chunk ->
                    val delta = chunk.text
                    if (!delta.isNullOrEmpty()) {
                        accumulated.append(delta)
                        onChunk(accumulated.toString())
                    }
                }
                accumulated.toString()
            }
            if (fullText.isNotBlank()) {
                AiResult.Success(fullText.trim())
            } else {
                AiResult.Error("Gemini returned an empty answer. Try again.")
            }
        } catch (e: TimeoutCancellationException) {
            Log.e(TAG, "Gemini request timed out after fallback", e)
            AiResult.Error("Gemini timed out. Check your connection and try again.")
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Gemini request failed", e)
            val detail = e.localizedMessage.orEmpty()
            val message = when {
                "default firebaseapp is not initialized" in detail.lowercase() ->
                    MISSING_FIREBASE_CONFIG_MESSAGE
                "app check" in detail.lowercase() || "403" in detail ->
                    buildAppCheckErrorMessage()
                "429" in detail || "quota" in detail.lowercase() ->
                    "Gemini rate limit reached. Wait a moment and try again."
                else -> detail.ifBlank { "No answer this time. Try again in a minute." }
            }
            AiResult.Error(message)
        }
    }

    private suspend fun <T> runWithFallback(
        block: suspend (GenerativeModel) -> T
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primaryModel) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model timed out after ${PRIMARY_TIMEOUT_MS}ms; falling back", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) {
                throw e
            }
            Log.w(TAG, "Primary model hit transient error; falling back", e)
        }
        return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallbackModel) }
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) {
            return true
        }
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
        }
        return false
    }

    companion object {
        private const val TAG = "GeminiCoachService"
        private const val PRIMARY_TIMEOUT_MS = 25_000L
        private const val FALLBACK_TIMEOUT_MS = 35_000L
        private const val MAX_PROMPT_CHARS = 12_000
        const val MISSING_FIREBASE_CONFIG_MESSAGE =
            "AI Roast needs Firebase config (app/google-services.json) in this build. Add GOOGLE_SERVICES_JSON_BASE64 in GitHub Secrets and rebuild."

        internal fun buildAppCheckErrorMessage(
            state: AppCheckState = lastAppCheckState,
            initError: String = lastAppCheckError,
            isDebugBuild: Boolean = BuildConfig.DEBUG
        ): String = when {
            state == AppCheckState.MISSING_SITE_KEY ->
                "AI verification key (recaptcha_site_key) is missing from this release build."
            state == AppCheckState.INIT_FAILED ->
                "AI verification failed to start${if (initError.isNotBlank()) ": $initError" else "."}"
            isDebugBuild ->
                "Gemini rejected this debug build's App Check token. Register the debug token from logcat in Firebase Console > App Check."
            else ->
                "Gemini rejected this release APK's App Check token. Add your release keystore SHA-256 in Firebase Console (Project settings > Android app) and reCAPTCHA Enterprise key, then retry."
        }

        private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
        private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
        private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
            "unavailable",
            "overloaded",
            "high demand",
            "resource exhausted",
            "resource_exhausted",
            "quota",
            "rate limit",
            "too many requests",
            "deadline exceeded"
        )

        private fun hasActiveNetwork(context: Context): Boolean {
            val cm = context.getSystemService(ConnectivityManager::class.java) ?: return false
            val network = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(network) ?: return false
            return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
        }
    }
}
