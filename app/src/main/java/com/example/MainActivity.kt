package com.example

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color as AndroidColor
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.ViewGroup
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewFeature
import com.example.bridge.CookedChessBridge
import com.example.data.AppUpdateChecker
import com.example.data.ChessComSyncRepository
import com.example.data.GeminiCoachService
import com.example.data.InAppApkDownloader
import com.example.data.NativeBackupStore
import com.example.data.SharedPgnExtractor
import com.example.data.UpdateNotificationHelper
import com.example.ui.theme.CookedChessLabTheme

class MainActivity : ComponentActivity() {
    private var webViewRef: WebView? = null
    private var bridgeRef: CookedChessBridge? = null
    private var pendingSharedPayload: String? = null
    private var isSplashReady = false
    private val mainHandler = Handler(Looper.getMainLooper())
    private val splashFallbackRunnable = Runnable { isSplashReady = true }

    override fun onCreate(savedInstanceState: Bundle?) {
        val splashScreen = installSplashScreen()
        splashScreen.setKeepOnScreenCondition { !isSplashReady }
        mainHandler.postDelayed(splashFallbackRunnable, SPLASH_MAX_HOLD_MS)

        super.onCreate(savedInstanceState)

        // Configure Firebase App Check with launch intent before UI or Firebase calls.
        configureAppCheck(this, intent)

        if (savedInstanceState == null) {
            pendingSharedPayload = SharedPgnExtractor.extract(this, intent)
                ?.let(SharedPgnExtractor::toBridgePayload)
        }

        val darkBarColor = AndroidColor.parseColor("#0E1110")
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(darkBarColor),
            navigationBarStyle = SystemBarStyle.dark(darkBarColor)
        )

        val backupStore = NativeBackupStore(applicationContext)
        val syncRepo = ChessComSyncRepository(applicationContext)
        val geminiService = GeminiCoachService(applicationContext)
        val updateChecker = AppUpdateChecker(applicationContext)
        val updateNotificationHelper = UpdateNotificationHelper(applicationContext, backupStore).also {
            it.ensureChannel()
        }
        val apkDownloader = InAppApkDownloader(applicationContext).also {
            it.cleanupStaleFiles()
        }

        setContent {
            CookedChessLabTheme {
                CookedChessAppScreen(
                    backupStore = backupStore,
                    syncRepo = syncRepo,
                    geminiService = geminiService,
                    updateChecker = updateChecker,
                    updateNotificationHelper = updateNotificationHelper,
                    apkDownloader = apkDownloader,
                    onWebViewCreated = { webView, bridge ->
                        webViewRef = webView
                        bridgeRef = bridge
                        pendingSharedPayload?.let { payload ->
                            bridge.queueSharedPgn(payload)
                            pendingSharedPayload = null
                        }
                    },
                    onInitialPageReady = {
                        isSplashReady = true
                        mainHandler.removeCallbacks(splashFallbackRunnable)
                        bridgeRef?.markPageReady()
                    }
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val payload = SharedPgnExtractor.extract(this, intent)
            ?.let(SharedPgnExtractor::toBridgePayload)
            ?: return
        val currentBridge = bridgeRef
        if (currentBridge != null) {
            currentBridge.queueSharedPgn(payload)
        } else {
            pendingSharedPayload = payload
        }
    }

    override fun onResume() {
        super.onResume()
        webViewRef?.onResume()
        bridgeRef?.notifyInstallPermissionChanged()
        bridgeRef?.notifyAppResumed()
    }

    override fun onPause() {
        webViewRef?.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(splashFallbackRunnable)
        bridgeRef?.detach()
        bridgeRef = null
        webViewRef?.apply {
            stopLoading()
            removeJavascriptInterface(CookedChessBridge.JS_INTERFACE_NAME)
            (parent as? ViewGroup)?.removeView(this)
            destroy()
        }
        webViewRef = null
        super.onDestroy()
    }

    companion object {
        const val APP_ASSET_HOST = "appassets.androidplatform.net"
        const val START_URL = "https://$APP_ASSET_HOST/assets/www/index.html"
        private const val SPLASH_MAX_HOLD_MS = 600L
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun CookedChessAppScreen(
    backupStore: NativeBackupStore,
    syncRepo: ChessComSyncRepository,
    geminiService: GeminiCoachService,
    updateChecker: AppUpdateChecker,
    updateNotificationHelper: UpdateNotificationHelper,
    apkDownloader: InAppApkDownloader,
    onWebViewCreated: (WebView, CookedChessBridge) -> Unit,
    onInitialPageReady: () -> Unit
) {
    val context = LocalContext.current
    val webViewDesc = stringResource(R.string.webview_content_description)
    var activeTab by remember { mutableStateOf("home") }
    var overlayOpen by remember { mutableStateOf(false) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var webViewInstance by remember { mutableStateOf<WebView?>(null) }

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            updateNotificationHelper.ensureChannel()
        }
    }

    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            !backupStore.hasAskedNotificationPermission() &&
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            backupStore.markNotificationPermissionAsked()
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    val assetLoader = remember(context) {
        WebViewAssetLoader.Builder()
            .setDomain(MainActivity.APP_ASSET_HOST)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
            .build()
    }

    val bridge = remember(
        context,
        backupStore,
        syncRepo,
        geminiService,
        updateChecker,
        updateNotificationHelper,
        apkDownloader
    ) {
        CookedChessBridge(
            context = context,
            backupStore = backupStore,
            syncRepo = syncRepo,
            geminiService = geminiService,
            updateChecker = updateChecker,
            updateNotificationHelper = updateNotificationHelper,
            apkDownloader = apkDownloader,
            onActiveTabChanged = { tab -> activeTab = tab },
            onOverlayChanged = { open -> overlayOpen = open }
        )
    }

    DisposableEffect(bridge) {
        onDispose {
            bridge.detach()
        }
    }

    BackHandler(enabled = activeTab != "home" || overlayOpen) {
        val currentWebView = webViewInstance
        if (currentWebView != null) {
            currentWebView.evaluateJavascript("window.__cookedHandleBack?.()") { result ->
                if (result == "false") {
                    overlayOpen = false
                    activeTab = "home"
                }
            }
        } else {
            overlayOpen = false
            activeTab = "home"
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .windowInsetsPadding(WindowInsets.safeDrawing)
    ) {
        AndroidView(
            modifier = Modifier
                .fillMaxSize()
                .testTag("chess_webview")
                .semantics { contentDescription = webViewDesc },
            factory = { ctx ->
                WebView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    setBackgroundColor(AndroidColor.parseColor("#0E1110"))
                    setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
                    isVerticalScrollBarEnabled = false
                    isHorizontalScrollBarEnabled = false
                    isLongClickable = true

                    configureHardenedSettings(settings)

                    addJavascriptInterface(bridge, CookedChessBridge.JS_INTERFACE_NAME)
                    bridge.attachWebView(this)

                    webViewClient = object : WebViewClient() {
                        override fun shouldInterceptRequest(
                            view: WebView,
                            request: WebResourceRequest
                        ): WebResourceResponse? {
                            val uri = request.url
                            if (uri.scheme == "https" && uri.host == MainActivity.APP_ASSET_HOST) {
                                return assetLoader.shouldInterceptRequest(uri)
                            }
                            return super.shouldInterceptRequest(view, request)
                        }

                        override fun shouldOverrideUrlLoading(
                            view: WebView,
                            request: WebResourceRequest
                        ): Boolean {
                            val uri = request.url
                            if (uri.scheme == "https" && uri.host == MainActivity.APP_ASSET_HOST) {
                                return false
                            }
                            if (uri.scheme == "https") {
                                openExternalBrowser(ctx, uri)
                            }
                            return true
                        }

                        override fun onPageFinished(view: WebView, url: String?) {
                            super.onPageFinished(view, url)
                            if (url?.startsWith("https://${MainActivity.APP_ASSET_HOST}/") == true) {
                                loadError = null
                                onInitialPageReady()
                            }
                        }

                        override fun onReceivedError(
                            view: WebView,
                            request: WebResourceRequest,
                            error: WebResourceError
                        ) {
                            super.onReceivedError(view, request, error)
                            if (request.isForMainFrame) {
                                Log.e(TAG, "Main frame load error: ${error.description}")
                                loadError = error.description?.toString()
                                    ?: ctx.getString(R.string.error_webview_load)
                                onInitialPageReady()
                            }
                        }

                        override fun onRenderProcessGone(
                            view: WebView,
                            detail: RenderProcessGoneDetail
                        ): Boolean {
                            Log.w(TAG, "WebView renderer exited (didCrash=${detail.didCrash()})")
                            loadError = ctx.getString(R.string.error_webview_load)
                            onInitialPageReady()
                            return true
                        }
                    }

                    loadUrl(MainActivity.START_URL)
                    webViewInstance = this
                    onWebViewCreated(this, bridge)
                }
            }
        )

        val currentError = loadError
        if (currentError != null) {
            ErrorOverlay(
                message = currentError,
                onRetry = {
                    loadError = null
                    webViewInstance?.loadUrl(MainActivity.START_URL)
                }
            )
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
private fun configureHardenedSettings(settings: WebSettings) {
    settings.javaScriptEnabled = true
    settings.domStorageEnabled = true
    settings.allowFileAccess = false
    settings.allowContentAccess = false
    settings.setSupportMultipleWindows(false)
    settings.javaScriptCanOpenWindowsAutomatically = false
    settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
    settings.mediaPlaybackRequiresUserGesture = false
    settings.cacheMode = WebSettings.LOAD_DEFAULT
    settings.useWideViewPort = true
    settings.loadWithOverviewMode = true
    settings.builtInZoomControls = false
    settings.displayZoomControls = false

    if (WebViewFeature.isFeatureSupported(WebViewFeature.OFF_SCREEN_PRERASTER) &&
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
    ) {
        WebSettingsCompat.setOffscreenPreRaster(settings, true)
    }

    if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING) &&
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
    ) {
        WebSettingsCompat.setAlgorithmicDarkeningAllowed(settings, true)
    }
}

private fun openExternalBrowser(context: android.content.Context, uri: Uri) {
    try {
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            addCategory(Intent.CATEGORY_BROWSABLE)
        }
        context.startActivity(intent)
    } catch (e: Exception) {
        Log.w(TAG, "No handler for external URL: $uri", e)
    }
}

@Composable
private fun ErrorOverlay(
    message: String,
    onRetry: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = Icons.Rounded.Warning,
                contentDescription = stringResource(R.string.error_webview_load),
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(48.dp)
            )
            Spacer(modifier = Modifier.height(16.dp))
            Text(
                text = message,
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onBackground,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(24.dp))
            Button(
                onClick = onRetry,
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary
                ),
                modifier = Modifier.testTag("retry_webview_button")
            ) {
                Icon(
                    imageVector = Icons.Rounded.Refresh,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.size(8.dp))
                Text(text = stringResource(R.string.action_retry))
            }
        }
    }
}

private const val TAG = "MainActivity"
