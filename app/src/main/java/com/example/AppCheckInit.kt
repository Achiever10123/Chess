package com.example

import android.content.Context
import android.content.Intent
import android.util.Log
import com.google.firebase.FirebaseApp
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.appcheck.debug.DebugAppCheckProviderFactory
import com.google.firebase.appcheck.recaptcha.RecaptchaAppCheckProviderFactory

private const val TAG = "AppCheckInit"

private const val DEBUG_TOKEN_EXTRA = "FIREBASE_APPCHECK_DEBUG_TOKEN"
private const val DEBUG_STORE_PREFIX = "com.google.firebase.appcheck.debug.store."
private const val DEBUG_SECRET_KEY = "com.google.firebase.appcheck.debug.DEBUG_SECRET"
private const val RECAPTCHA_SITE_KEY_RES = "recaptcha_site_key"

fun ensureFirebaseInitialized(context: Context): Boolean {
    val appContext = context.applicationContext ?: context
    return try {
        if (FirebaseApp.getApps(appContext).isNotEmpty()) {
            true
        } else {
            val initialized = FirebaseApp.initializeApp(appContext)
            if (initialized == null && FirebaseApp.getApps(appContext).isEmpty()) {
                Log.e(
                    TAG,
                    "FirebaseApp.initializeApp returned null. Verify app/google-services.json was present during build."
                )
                false
            } else {
                true
            }
        }
    } catch (e: Exception) {
        Log.e(TAG, "Failed to initialize FirebaseApp", e)
        false
    }
}

enum class AppCheckState {
    UNINITIALIZED,
    READY,
    MISSING_SITE_KEY,
    INIT_FAILED
}

@Volatile
var lastAppCheckState: AppCheckState = AppCheckState.UNINITIALIZED
    private set

@Volatile
var lastAppCheckError: String = ""
    private set

fun configureAppCheck(context: Context, intent: Intent?) {
    try {
        if (!ensureFirebaseInitialized(context)) {
            lastAppCheckState = AppCheckState.INIT_FAILED
            lastAppCheckError = "Default FirebaseApp is not initialized."
            Log.e(TAG, "Skipping App Check setup because default FirebaseApp is not initialized.")
            return
        }

        if (BuildConfig.DEBUG) {
            val debugToken = intent?.getStringExtra(DEBUG_TOKEN_EXTRA)

            if (!debugToken.isNullOrEmpty()) {
                val persistenceKey = FirebaseApp.getInstance().persistenceKey
                val prefs = context.getSharedPreferences(
                    "$DEBUG_STORE_PREFIX$persistenceKey",
                    Context.MODE_PRIVATE
                )
                // Must use commit() so the debug secret is persisted before provider initialization.
                prefs.edit()
                    .putString(DEBUG_SECRET_KEY, debugToken)
                    .commit()
                Log.d(TAG, "App Check debug secret configured.")
            } else {
                Log.w(TAG, "No debug token found in launch intent extra.")
            }

            FirebaseAppCheck.getInstance().installAppCheckProviderFactory(
                DebugAppCheckProviderFactory.getInstance()
            )
            lastAppCheckState = AppCheckState.READY
            lastAppCheckError = ""
            Log.d(TAG, "DebugAppCheckProviderFactory installed.")
        } else {
            val resId = context.resources.getIdentifier(
                RECAPTCHA_SITE_KEY_RES,
                "string",
                context.packageName
            )
            if (resId != 0) {
                val siteKey = context.getString(resId)
                if (siteKey.isNotBlank()) {
                    FirebaseAppCheck.getInstance().installAppCheckProviderFactory(
                        RecaptchaAppCheckProviderFactory.getInstance(siteKey)
                    )
                    lastAppCheckState = AppCheckState.READY
                    lastAppCheckError = ""
                    Log.d(TAG, "RecaptchaAppCheckProviderFactory installed.")
                } else {
                    lastAppCheckState = AppCheckState.MISSING_SITE_KEY
                    lastAppCheckError = "recaptcha_site_key resource string is blank."
                    Log.e(TAG, lastAppCheckError)
                }
            } else {
                lastAppCheckState = AppCheckState.MISSING_SITE_KEY
                lastAppCheckError = "recaptcha_site_key string resource not found."
                Log.e(TAG, lastAppCheckError)
            }
        }
    } catch (e: Exception) {
        lastAppCheckState = AppCheckState.INIT_FAILED
        lastAppCheckError = e.localizedMessage?.take(160).orEmpty().ifBlank { e.javaClass.simpleName }
        Log.e(TAG, "Failed to initialize Firebase App Check", e)
    }
}
