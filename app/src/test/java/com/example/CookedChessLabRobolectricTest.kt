package com.example

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.test.core.app.ApplicationProvider
import com.example.bridge.CookedChessBridge
import com.example.data.AiResult
import com.example.data.ApkDownloadResult
import com.example.data.AppUpdateChecker
import com.example.data.ChessComSyncRepository
import com.example.data.GeminiCoachService
import com.example.data.InAppApkDownloader
import com.example.data.NativeBackupStore
import com.example.data.SharedPgnExtractor
import com.example.data.SharedPgnResult
import com.example.data.SyncResult
import com.example.data.UpdateCheckResult
import com.example.data.UpdateNotificationHelper
import java.util.Calendar
import java.util.TimeZone
import kotlinx.coroutines.test.runTest
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CookedChessLabRobolectricTest {

    private fun utcMillis(year: Int, monthZeroBased: Int, day: Int): Long {
        val cal = Calendar.getInstance(TimeZone.getTimeZone("UTC"))
        cal.set(year, monthZeroBased, day, 12, 0, 0)
        cal.set(Calendar.MILLISECOND, 0)
        return cal.timeInMillis
    }

    @Test
    fun `app name matches Cooked Chess Lab`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        assertEquals("Cooked Chess Lab", context.getString(R.string.app_name))
    }

    @Test
    fun `native backup store persists allowed keys and rejects invalid keys`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val writer = NativeBackupStore(context)

        assertTrue(writer.saveSyncNow("opts", """{"theme":"Felt","user":"TheSilentAchiever"}"""))
        assertTrue(writer.saveSyncNow("lab", """{"score":3,"streak":2,"again":1}"""))
        assertTrue(writer.saveSyncNow("games", """{"games":{"id1":{"r":"win"}},"stats":null,"at":100}"""))
        assertFalse(writer.saveSyncNow("evil_key", """{"bad":true}"""))
        writer.saveLastSyncAt(1_767_225_600_000L)

        // Fresh instance simulates app restart / update
        val reader = NativeBackupStore(context)
        assertTrue(reader.load("opts").contains("TheSilentAchiever"))
        assertTrue(reader.load("lab").contains("\"score\":3"))
        assertTrue(reader.load("games").contains("id1"))
        assertEquals("", reader.load("evil_key"))
        assertEquals(1_767_225_600_000L, reader.getLastSyncAt())
    }

    @Test
    fun `initial sync selects full archive history and incremental uses 40 day overlap`() {
        val archives = listOf(
            "https://api.chess.com/pub/player/thesilentachiever/games/2026/12",
            "https://api.chess.com/pub/player/thesilentachiever/games/2026/05",
            "https://api.chess.com/pub/player/thesilentachiever/games/2026/06",
            "https://api.chess.com/pub/player/thesilentachiever/games/2026/07",
            "https://api.chess.com/pub/player/thesilentachiever/games/2026/08",
            "https://api.chess.com/pub/player/thesilentachiever/games/2026/09",
            "https://api.chess.com/pub/player/thesilentachiever/games/2026/10",
            "https://api.chess.com/pub/player/thesilentachiever/games/2026/11",
            "https://api.chess.com/pub/player/thesilentachiever/games/2026/12"
        )
        val now = utcMillis(2026, Calendar.DECEMBER, 31)

        val initial = ChessComSyncRepository.selectArchiveUrls(archives, 0L, now)
        assertEquals(8, initial.size)
        assertTrue(initial.first().endsWith("2026/05"))
        assertTrue(initial.last().endsWith("2026/12"))

        val lastSync = utcMillis(2026, Calendar.DECEMBER, 15)
        val incremental = ChessComSyncRepository.selectArchiveUrls(archives, lastSync, now)
        assertEquals(2, incremental.size)
        assertTrue(incremental.first().endsWith("2026/11"))
        assertTrue(incremental.last().endsWith("2026/12"))

        // Safety cap keeps the most recent MAX_ARCHIVE_MONTHS entries
        val many = (1..130).map { idx ->
            val year = 2016 + (idx - 1) / 12
            val month = ((idx - 1) % 12) + 1
            "https://api.chess.com/pub/player/alice/games/$year/${month.toString().padStart(2, '0')}"
        }
        val capped = ChessComSyncRepository.selectArchiveUrls(many, 0L, now)
        assertEquals(ChessComSyncRepository.MAX_ARCHIVE_MONTHS, capped.size)
        assertEquals(many.last(), capped.last())
    }

    @Test
    fun `sync sends User-Agent, filters unsafe archive hosts, and handles responses`() = runTest {
        val seenAgents = mutableListOf<String?>()
        val seenUrls = mutableListOf<String>()
        val now = utcMillis(2026, Calendar.DECEMBER, 31)

        val client = OkHttpClient.Builder()
            .addInterceptor { chain ->
                val req = chain.request()
                seenAgents.add(req.header("User-Agent"))
                val url = req.url.toString()
                seenUrls.add(url)
                val body = when {
                    url.endsWith("/stats") -> """{"chess_rapid":{"last":{"rating":512}}}"""
                    url.endsWith("/games/archives") -> """{"archives":[
                        "https://api.chess.com/pub/player/thesilentachiever/games/2026/12",
                        "https://evil.example.com/pub/player/thesilentachiever/games/2026/12"
                    ]}"""
                    url.endsWith("/games/2026/12") -> """{"games":[{"uuid":"u1"}]}"""
                    else -> """{}"""
                }
                Response.Builder()
                    .request(req)
                    .protocol(Protocol.HTTP_1_1)
                    .code(200)
                    .message("OK")
                    .body(body.toResponseBody("application/json".toMediaType()))
                    .build()
            }
            .build()

        val repo = ChessComSyncRepository(
            httpClient = client,
            isOnlineCheck = { true },
            clockMs = { now }
        )

        val result = repo.sync("TheSilentAchiever", 0L)
        assertTrue(result is SyncResult.Success)
        val success = result as SyncResult.Success
        assertTrue(success.statsJson.contains("512"))
        val archives = JSONArray(success.archivesJsonArray)
        assertEquals(1, archives.length())
        assertTrue(archives.getString(0).contains("u1"))
        assertTrue(seenAgents.all { it == ChessComSyncRepository.USER_AGENT })
        assertFalse(seenUrls.any { it.contains("evil.example.com") })
    }

    @Test
    fun `sync returns clear errors when offline, invalid username, 404, or 429`() = runTest {
        val offlineRepo = ChessComSyncRepository(isOnlineCheck = { false })
        val offline = offlineRepo.sync("TheSilentAchiever", 0L)
        assertTrue(offline is SyncResult.Error && (offline).message.contains("offline", ignoreCase = true))

        val badUser = offlineRepo.sync("bad user!!", 0L)
        assertTrue(badUser is SyncResult.Error && (badUser).message.contains("valid", ignoreCase = true))

        val notFoundClient = OkHttpClient.Builder()
            .addInterceptor { chain ->
                Response.Builder()
                    .request(chain.request())
                    .protocol(Protocol.HTTP_1_1)
                    .code(404)
                    .message("Not Found")
                    .body("{}".toResponseBody("application/json".toMediaType()))
                    .build()
            }
            .build()
        val notFound = ChessComSyncRepository(httpClient = notFoundClient, isOnlineCheck = { true })
            .sync("nobody_here_12345", 0L)
        assertTrue(notFound is SyncResult.Error && notFound.message.contains("not found", ignoreCase = true))

        val rateLimitClient = OkHttpClient.Builder()
            .addInterceptor { chain ->
                Response.Builder()
                    .request(chain.request())
                    .protocol(Protocol.HTTP_1_1)
                    .code(429)
                    .message("Too Many Requests")
                    .body("{}".toResponseBody("application/json".toMediaType()))
                    .build()
            }
            .build()
        val rateLimit = ChessComSyncRepository(httpClient = rateLimitClient, isOnlineCheck = { true })
            .sync("TheSilentAchiever", 0L)
        assertTrue(rateLimit is SyncResult.Error && rateLimit.message.contains("rate limit", ignoreCase = true))
    }

    @Test
    fun `bridge clipboard copy and read round trip backup JSON`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val store = NativeBackupStore(context)
        val bridge = CookedChessBridge(
            context = context,
            backupStore = store,
            syncRepo = ChessComSyncRepository(isOnlineCheck = { false }),
            geminiService = GeminiCoachService(isOnlineCheck = { false }),
            updateChecker = AppUpdateChecker(isOnlineCheck = { false }),
            updateNotificationHelper = UpdateNotificationHelper(context, store, canPostCheck = { false }),
            onActiveTabChanged = {}
        )
        val payload = """{"saved":{"games":{"g1":{"r":"win"}}}}"""
        assertTrue(bridge.copyText(payload))
        assertEquals(payload, bridge.readClipboard())
        assertEquals("Achiever10123/Chess", AppUpdateChecker.DEFAULT_REPO)
        assertTrue(bridge.setUpdateRepo("Silent/CookedChess"))
        assertEquals("Silent/CookedChess", bridge.getUpdateRepo())
        assertTrue(bridge.setUpdateRepo(""))
        assertEquals("Achiever10123/Chess", bridge.getUpdateRepo())
        assertFalse(bridge.setUpdateRepo("invalid repo"))
        assertFalse(bridge.openReleaseUrl("https://evil.example.com/app.apk"))
        // Haptic bridge validates allowlist safely without throwing in JVM tests
        bridge.haptic("move")
        bridge.haptic("capture")
        bridge.haptic("invalid_haptic_kind")
        bridge.detach()
    }

    @Test
    fun `update checker compares semver tags and validates GitHub URLs`() {
        assertTrue(AppUpdateChecker.isNewerVersion("v1.0.1", "1.0"))
        assertTrue(AppUpdateChecker.isNewerVersion("v1.2.0", "1.1.9"))
        assertTrue(AppUpdateChecker.isNewerVersion("2.0", "1.9.9"))
        assertFalse(AppUpdateChecker.isNewerVersion("v1.0.0", "1.0"))
        assertFalse(AppUpdateChecker.isNewerVersion("v0.9.9", "1.0"))
        assertFalse(AppUpdateChecker.isNewerVersion("not-a-version", "1.0"))

        assertTrue(AppUpdateChecker.isAllowedReleaseUrl("https://github.com/owner/repo/releases/tag/v1.0.2"))
        assertFalse(AppUpdateChecker.isAllowedReleaseUrl("http://github.com/owner/repo/releases/tag/v1.0.2"))
        assertFalse(AppUpdateChecker.isAllowedReleaseUrl("https://evil.example.com/releases/tag/v1.0.2"))
    }

    @Test
    fun `update checker handles available, up to date, offline, and unsafe payloads`() = runTest {
        val availableClient = OkHttpClient.Builder()
            .addInterceptor { chain ->
                Response.Builder()
                    .request(chain.request())
                    .protocol(Protocol.HTTP_1_1)
                    .code(200)
                    .message("OK")
                    .body(
                        """{"tag_name":"v1.2.0","published_at":"2027-01-01T08:00:00Z","html_url":"https://github.com/Achiever10123/Chess/releases/tag/v1.2.0","body":"Faster sync.","assets":[{"name":"cooked-chess-v1.2.0.apk","size":12582912,"browser_download_url":"https://github.com/Achiever10123/Chess/releases/download/v1.2.0/cooked-chess-v1.2.0.apk"},{"name":"evil.apk","size":1,"browser_download_url":"https://evil.example.com/evil.apk"}]}"""
                            .toResponseBody("application/json".toMediaType())
                    )
                    .build()
            }
            .build()
        val checker = AppUpdateChecker(httpClient = availableClient, isOnlineCheck = { true })
        val available = checker.checkLatestRelease("Achiever10123/Chess", "1.0")
        assertTrue(available is UpdateCheckResult.UpdateAvailable)
        val avail = available as UpdateCheckResult.UpdateAvailable
        assertEquals("v1.2.0", avail.latestVersion)
        assertEquals("cooked-chess-v1.2.0.apk", avail.apkFileName)
        assertEquals(12582912L, avail.apkSizeBytes)
        assertEquals("2027-01-01", avail.publishedAt)
        assertTrue(avail.apkDownloadUrl.startsWith("https://github.com/Achiever10123/Chess/releases/download/"))

        val upToDate = checker.checkLatestRelease("Achiever10123/Chess", "1.2.0")
        assertTrue(upToDate is UpdateCheckResult.UpToDate)

        val offline = AppUpdateChecker(isOnlineCheck = { false })
            .checkLatestRelease("owner/repo", "1.0")
        assertTrue(offline is UpdateCheckResult.Error && offline.message.contains("offline", ignoreCase = true))

        val unsafeClient = OkHttpClient.Builder()
            .addInterceptor { chain ->
                Response.Builder()
                    .request(chain.request())
                    .protocol(Protocol.HTTP_1_1)
                    .code(200)
                    .message("OK")
                    .body(
                        """{"tag_name":"v9.9.9","html_url":"https://evil.example.com/download.apk","body":"Nope"}"""
                            .toResponseBody("application/json".toMediaType())
                    )
                    .build()
            }
            .build()
        val unsafe = AppUpdateChecker(httpClient = unsafeClient, isOnlineCheck = { true })
            .checkLatestRelease("owner/repo", "1.0")
        assertTrue(unsafe is UpdateCheckResult.Error && unsafe.message.contains("security", ignoreCase = true))
    }

    @Test
    fun `bundled web assets are complete, dark by default, and contain no claude dependency or keys`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val files = context.assets.list("www").orEmpty().toSet()
        assertTrue(files.containsAll(listOf("index.html", "style.css", "app.js", "openings.js", "chess.js", "chess-js-LICENSE.txt")))

        val html = context.assets.open("www/index.html").bufferedReader().use { it.readText() }
        assertTrue(html.contains("""data-theme="dark""""))
        assertTrue(html.contains("""id="home""""))
        assertTrue(html.contains("""id="homeStartBtn""""))
        assertTrue(html.contains("""id="roastChecklist""""))
        assertTrue(html.contains("""id="wrappedProgressChart""""))
        assertTrue(html.contains("""id="wrappedKpiBlitz""""))
        assertTrue(html.contains("""id="twinClock""""))
        assertTrue(html.contains("""id="a2""""))
        assertTrue(html.contains("""id="a3""""))
        assertTrue(html.contains("""id="b3""""))
        assertTrue(html.contains("""id="openings""""))
        assertTrue(html.contains("""id="suggest""""))
        assertTrue(html.contains("""id="updateModal""""))
        assertTrue(html.contains("""id="modalDownloadBtn""""))
        assertTrue(html.contains("""id="headerSoundBtn""""))
        assertTrue(html.contains("""id="headerSettingsBtn""""))
        assertTrue(html.contains("""id="highlights""""))

        val appJs = context.assets.open("www/app.js").bufferedReader().use { it.readText() }
        val openingsJs = context.assets.open("www/openings.js").bufferedReader().use { it.readText() }
        assertFalse(appJs.contains("window.claude"))
        assertFalse(appJs.contains("AIza"))
        assertTrue(appJs.contains("You coach a beginner rated about 500."))
        assertTrue(appJs.contains("CookedChessBridge"))
        assertTrue(appJs.contains("Achiever10123/Chess"))
        assertTrue(appJs.contains("drawArrows"))
        assertTrue(appJs.contains("animatePieceMove"))
        assertTrue(appJs.contains("findSuggestedMove"))
        assertTrue(appJs.contains("renderMiniBoard"))
        assertTrue(appJs.contains("renderProgressChart"))
        assertTrue(appJs.contains("piece-layer"))
        assertTrue(appJs.contains("tabIcons"))
        assertTrue(appJs.contains("createBuffer"))
        assertTrue(appJs.contains("bandpass"))
        assertTrue(appJs.contains("woodHit"))
        assertTrue(appJs.contains("playSelectSound"))
        assertTrue(appJs.contains("showUpdateModal"))
        assertTrue(appJs.contains("downloadUpdateApk"))
        assertTrue(appJs.contains("__cookedDownloadProgress"))
        assertTrue(html.contains("""id="modalDownloadBox""""))
        assertTrue(html.contains("""id="modalDlFill""""))
        assertTrue(appJs.contains("OpeningsLab"))
        assertTrue(openingsJs.contains("Italian Game"))
        assertTrue(openingsJs.contains("Sicilian Defense"))
        assertTrue(openingsJs.contains("Queen’s Gambit"))

        val css = context.assets.open("www/style.css").bufferedReader().use { it.readText() }
        assertTrue(css.contains("position: fixed") || css.contains("position:fixed"))
        assertTrue(css.contains("bottom: calc(10px") || css.contains("bottom:calc(10px"))
        assertTrue(css.contains("repeat(4, minmax(0, 1fr))") || css.contains("repeat(4,minmax(0,1fr))"))
        assertTrue(css.contains("max-width: 536px") || css.contains("max-width:536px"))
        assertTrue(html.indexOf("""id="nav"""") > html.indexOf("</main>"))
        assertFalse(html.contains("\u2014"))
        assertFalse(appJs.contains("\u2014"))
        assertFalse(openingsJs.contains("\u2014"))
        assertFalse(css.contains("\u2014"))

        // Verify minimal text-free update modal keeps versions, progress bar, and buttons
        assertFalse(html.contains("""id="updateModalTitle""""))
        assertFalse(html.contains("""id="modalNotes""""))
        assertFalse(html.contains("""id="modalMeta""""))
        assertFalse(html.contains("""id="modalDownloadHint""""))
        assertFalse(html.contains("""id="modalDlStatus""""))
        assertFalse(html.contains("""id="modalDlBytes""""))
        assertTrue(html.contains("""id="modalCurrentVer""""))
        assertTrue(html.contains("""id="modalLatestVer""""))
        assertTrue(html.contains("""id="modalReleaseBtn""""))
        assertTrue(html.contains("""id="modalLaterBtn""""))
        assertTrue(html.contains("""id="closeUpdateModal""""))

        // Verify categorized piece sets and sound packs replace legacy 2D/3D settings
        assertTrue(appJs.contains("PIECE_CATEGORIES"))
        assertTrue(appJs.contains("SOUND_PACKS"))
        assertTrue(appJs.contains("piece-preview-strip"))
        assertTrue(appJs.contains("safePieceSet"))
        assertTrue(appJs.contains("safeSoundPack"))
        assertFalse(appJs.contains("'Piece style',['3D','2D']"))
        assertTrue(css.contains("width: 90%"))
        assertTrue(css.contains("modalCardIn"))
        assertTrue(css.contains("panelIn"))
        assertTrue(appJs.contains("""width="9" height="9""""))

        // Verify only Staunty and Maestro Lichess SVG sets are bundled offline (12 SVGs each, no scripts)
        val expectedSets = listOf("staunty", "maestro")
        val expectedPieces = listOf("wP", "wN", "wB", "wR", "wQ", "wK", "bP", "bN", "bB", "bR", "bQ", "bK")
        val bundledPieceDirs = context.assets.list("www/assets/pieces").orEmpty()
            .map { it.substringBefore('/') }
            .toSet()
        assertEquals(expectedSets.toSet(), bundledPieceDirs)
        for (setId in expectedSets) {
            for (piece in expectedPieces) {
                val svg = context.assets.open("www/assets/pieces/$setId/$piece.svg").bufferedReader().use { it.readText() }
                assertTrue("Missing <svg in $setId/$piece.svg", svg.contains("<svg"))
                assertFalse("Unsafe <script in $setId/$piece.svg", svg.contains("<script", ignoreCase = true))
            }
        }

        // Verify bundled sound packs exist offline and are non-empty
        for (file in listOf("Move.mp3", "Capture.mp3", "Select.mp3", "Confirmation.mp3", "Error.mp3")) {
            val bytes = context.assets.open("www/assets/sounds/standard/$file").use { it.readBytes() }
            assertTrue("Empty standard/$file", bytes.size > 500)
        }
        for (file in listOf("Move.mp3", "Capture.mp3", "Check.mp3", "Victory.mp3", "Defeat.mp3", "Draw.mp3")) {
            val bytes = context.assets.open("www/assets/sounds/woodland/$file").use { it.readBytes() }
            assertTrue("Empty woodland/$file", bytes.size > 500)
        }
        for (file in listOf("Move.mp3", "Capture.mp3", "Check.mp3", "Confirmation.mp3", "Error.mp3", "Victory.mp3", "Defeat.mp3", "Draw.mp3")) {
            val bytes = context.assets.open("www/assets/sounds/thud/$file").use { it.readBytes() }
            assertTrue("Empty thud/$file", bytes.size > 500)
        }
        for (file in listOf("Move.mp3", "Capture.mp3", "Check.mp3", "GenericNotify.mp3", "Victory.mp3", "Defeat.mp3", "Draw.mp3")) {
            val bytes = context.assets.open("www/assets/sounds/sfx/$file").use { it.readBytes() }
            assertTrue("Empty sfx/$file", bytes.size > 500)
        }

        // Verify custom board color themes and swatch picker
        for (theme in listOf("Classic", "Walnut", "Emerald", "Blue", "Felt", "Maple", "Ocean", "Slate", "Cherry", "Candy")) {
            assertTrue("Missing theme $theme", appJs.contains("$theme:"))
        }
        assertTrue(appJs.contains("CUSTOM_THEME_KEY"))
        assertTrue(appJs.contains("safeHex"))
        assertTrue(appJs.contains("getBoardColors"))
        assertTrue(appJs.contains("theme-swatch-grid"))
        assertTrue(appJs.contains("custom-color-row"))
        assertTrue(css.contains(".theme-swatch-grid"))
        assertTrue(css.contains(".custom-color-row"))

        // Verify endgame cue sounds, preview button, visual piece browser, drag-and-drop, haptics, captured bar, and promotion picker
        assertTrue(appJs.contains("playCueSound"))
        assertTrue(appJs.contains("icon-pill-btn"))
        assertTrue(appJs.contains("renderPieceBrowser"))
        assertTrue(appJs.contains("piece-browser"))
        assertTrue(appJs.contains("activeDrag"))
        assertTrue(appJs.contains("drag-ghost"))
        assertTrue(appJs.contains("bridge.haptic"))
        assertTrue(appJs.contains("renderCapturedBar"))
        assertTrue(html.contains("""id="twinCapBar""""))
        assertTrue(html.contains("""id="promoModal""""))
        assertTrue(html.contains("""id="promoGrid""""))
        assertTrue(appJs.contains("isPromotionMove"))
        assertTrue(appJs.contains("promptPromotion"))
        assertTrue(css.contains(".drag-ghost"))
        assertTrue(css.contains(".cap-bar"))
        assertTrue(css.contains(".piece-browser"))
        assertTrue(css.contains(".promo-grid"))

        // Verify puzzles were completely removed
        assertFalse(html.contains("""id="cooked""""))
        assertFalse(html.contains("""id="puzzleList""""))
        assertFalse(html.contains("""id="puzzleFilterBar""""))
        assertFalse(html.contains("""id="puzzleBestMeta""""))
        assertFalse(html.contains("""id="p1FlipBtn""""))
        assertFalse(html.contains("""id="p1CapBar""""))
        assertFalse(html.contains("""id="hint""""))
        assertFalse(html.contains("""id="a1""""))
        assertFalse(html.contains("""id="wrappedKpiStreak""""))
        assertFalse(appJs.contains("renderPuzzleList"))
        assertFalse(appJs.contains("SOLVED_CHECK_SVG"))
        assertFalse(appJs.contains("Best puzzle"))
        assertFalse(css.contains(".solved-check"))
        assertFalse(css.contains(".task-line"))

        // Verify time controls, move replay, send-to-Roast, flip buttons, tablet layout, and LowTime audio
        assertTrue(html.contains("""id="opHeaderFlipBtn""""))
        assertTrue(html.contains("""id="twinFlipBtn""""))
        assertTrue(html.contains("""id="twinTimeBar""""))
        assertTrue(html.contains("""id="twinReplayBar""""))
        assertTrue(html.contains("""id="twinPrevBtn""""))
        assertTrue(html.contains("""id="twinNextBtn""""))
        assertTrue(html.contains("""id="twinMoveStrip""""))
        assertTrue(html.contains("""id="twinRoastBtn""""))
        assertTrue(appJs.contains("ALLOWED_TIME_CONTROLS"))
        assertTrue(appJs.contains("safeTimeControl"))
        assertTrue(appJs.contains("playTick"))
        assertTrue(appJs.contains("renderTwinMoveStrip"))
        assertTrue(appJs.contains("getDisplayedTwinGame"))
        assertTrue(appJs.contains("twinLowWarned"))
        assertTrue(appJs.contains("twinFlagged"))
        assertTrue(appJs.contains("Twin ran out of time"))
        assertTrue(appJs.contains("playTick});"))
        assertTrue(openingsJs.contains("exploreFlip"))
        assertTrue(openingsJs.contains("deps.playTick"))
        assertTrue(css.contains(".split-layout"))
        assertTrue(css.contains("@media (min-width: 760px)"))
        assertTrue(css.contains(".replay-bar"))
        assertTrue(css.contains(".mini-icon-btn"))
        assertTrue(css.contains(".opp-clock.is-low"))
        assertTrue(appJs.contains("is-buffering"))
        assertTrue(appJs.contains("lastDlOpts"))
        assertTrue(css.contains("dlBufferRoll"))
        for (pack in listOf("standard", "woodland")) {
            val bytes = context.assets.open("www/assets/sounds/$pack/LowTime.mp3").use { it.readBytes() }
            assertTrue("Empty $pack/LowTime.mp3", bytes.size > 500)
        }

        // Verify UI polish, live highlights/recent games, and shared PGN roast wiring
        assertTrue(html.contains("""id="homePulseGames""""))
        assertTrue(html.contains("""id="homePulseRapid""""))
        assertTrue(html.contains("""id="homePulseBlitz""""))
        assertTrue(html.contains("""id="recentGamesList""""))
        assertTrue(html.contains("""id="roastPgnMeta""""))
        assertTrue(html.contains("""id="m2Box""""))
        assertTrue(appJs.contains("__cookedIncomingPgn"))
        assertTrue(appJs.contains("consumePendingSharedPgn"))
        assertTrue(appJs.contains("renderRecentGames"))
        assertTrue(appJs.contains("renderHighlights"))
        assertTrue(appJs.contains("__cookedAppResumed"))
        assertTrue(appJs.contains("db.fullUser"))
        assertTrue(appJs.contains("Syncing full history..."))
        assertFalse(appJs.contains("const HIGHLIGHTS=["))
    }

    @Test
    fun `update notification posts once per version and blocks unsafe URLs`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val store = NativeBackupStore(context)
        store.saveLastNotifiedVersion("")
        val helper = UpdateNotificationHelper(context, store, canPostCheck = { true })
        val nm = context.getSystemService(NotificationManager::class.java)
        val shadowNm = Shadows.shadowOf(nm)

        val unsafe = UpdateCheckResult.UpdateAvailable(
            currentVersion = "1.0",
            latestVersion = "v2.0.0",
            releaseUrl = "https://evil.example.com/app.apk",
            releaseNotes = "Bad link"
        )
        assertFalse(helper.notifyIfNewUpdate(unsafe))
        assertEquals(0, shadowNm.size())

        val v11 = UpdateCheckResult.UpdateAvailable(
            currentVersion = "1.0",
            latestVersion = "v1.1.0",
            releaseUrl = "https://github.com/owner/repo/releases/tag/v1.1.0",
            releaseNotes = "Real wood sounds and bottom nav."
        )
        assertTrue(helper.notifyIfNewUpdate(v11))
        assertEquals(1, shadowNm.size())
        assertEquals("v1.1.0", store.getLastNotifiedVersion())

        // Repeat check for the same version must not re-notify
        assertFalse(helper.notifyIfNewUpdate(v11))

        // A newer version must notify again
        val v12 = v11.copy(latestVersion = "v1.2.0")
        assertTrue(helper.notifyIfNewUpdate(v12))
        assertEquals("v1.2.0", store.getLastNotifiedVersion())

        // Missing permission must skip notification and not record version
        val noPermHelper = UpdateNotificationHelper(context, store, canPostCheck = { false })
        val v13 = v11.copy(latestVersion = "v1.3.0")
        assertFalse(noPermHelper.notifyIfNewUpdate(v13))
        assertEquals("v1.2.0", store.getLastNotifiedVersion())
    }

    @Test
    fun `in-app apk downloader validates hosts, checks APK header, and reports progress`() = runTest {
        assertTrue(InAppApkDownloader.isAllowedDownloadUrl("https://github.com/Achiever10123/Chess/releases/download/v1.1/app.apk"))
        assertTrue(InAppApkDownloader.isAllowedDownloadUrl("https://objects.githubusercontent.com/github-production-release-asset/abc"))
        assertTrue(InAppApkDownloader.isAllowedDownloadUrl("https://release-assets.githubusercontent.com/abc"))
        assertFalse(InAppApkDownloader.isAllowedDownloadUrl("http://github.com/Achiever10123/Chess/releases/download/v1.1/app.apk"))
        assertFalse(InAppApkDownloader.isAllowedDownloadUrl("https://evil.example.com/fake.apk"))

        val context = ApplicationProvider.getApplicationContext<Context>()
        val fakeApkBytes = byteArrayOf(0x50, 0x4B, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00)
        val okClient = OkHttpClient.Builder()
            .addInterceptor { chain ->
                Response.Builder()
                    .request(chain.request())
                    .protocol(Protocol.HTTP_1_1)
                    .code(200)
                    .message("OK")
                    .body(fakeApkBytes.toResponseBody("application/vnd.android.package-archive".toMediaType()))
                    .build()
            }
            .build()
        val seenPercents = mutableListOf<Int>()
        val okDownloader = InAppApkDownloader(context, okClient)
        val okResult = okDownloader.downloadApk(
            "https://github.com/Achiever10123/Chess/releases/download/v1.2/cooked.apk",
            expectedTotalBytes = fakeApkBytes.size.toLong()
        ) { p -> seenPercents.add(p.percent) }
        assertTrue(okResult is ApkDownloadResult.Success)
        assertEquals(100, seenPercents.last())
        assertTrue(InAppApkDownloader.hasZipMagic((okResult as ApkDownloadResult.Success).apkFile))

        val htmlClient = OkHttpClient.Builder()
            .addInterceptor { chain ->
                Response.Builder()
                    .request(chain.request())
                    .protocol(Protocol.HTTP_1_1)
                    .code(200)
                    .message("OK")
                    .body("<html>not an apk</html>".toResponseBody("text/html".toMediaType()))
                    .build()
            }
            .build()
        val badResult = InAppApkDownloader(context, htmlClient).downloadApk(
            "https://github.com/Achiever10123/Chess/releases/download/v1.2/cooked.apk"
        ) {}
        assertTrue(badResult is ApkDownloadResult.Error && badResult.message.contains("valid", ignoreCase = true))

        val blocked = okDownloader.downloadApk("https://evil.example.com/cooked.apk") {}
        assertTrue(blocked is ApkDownloadResult.Error && blocked.message.contains("security", ignoreCase = true))
    }

    @Test
    fun `in-app apk downloader buffers, retries on bad network, and resumes via HTTP Range`() = runTest {
        assertEquals(4L to 10L, InAppApkDownloader.parseContentRange("bytes 4-9/10"))
        assertEquals(null, InAppApkDownloader.parseContentRange("bytes 10-9/10"))
        assertEquals(null, InAppApkDownloader.parseContentRange("invalid"))

        val context = ApplicationProvider.getApplicationContext<Context>()
        val fullApk = byteArrayOf(0x50, 0x4B, 0x03, 0x04, 0x11, 0x22, 0x33, 0x44, 0x55, 0x66)
        val firstChunk = fullApk.copyOfRange(0, 4)
        val restChunk = fullApk.copyOfRange(4, fullApk.size)
        var attempt = 0
        val seenRanges = mutableListOf<String?>()

        val flakyClient = OkHttpClient.Builder()
            .addInterceptor { chain ->
                val req = chain.request()
                seenRanges.add(req.header("Range"))
                attempt++
                when (attempt) {
                    1 -> {
                        // First response sends partial bytes with full Content-Length (early EOF)
                        Response.Builder()
                            .request(req)
                            .protocol(Protocol.HTTP_1_1)
                            .code(200)
                            .message("OK")
                            .header("Content-Length", fullApk.size.toString())
                            .body(firstChunk.toResponseBody("application/octet-stream".toMediaType()))
                            .build()
                    }
                    2 -> {
                        // Second attempt hits a hard network drop
                        throw java.io.IOException("Simulated network drop")
                    }
                    else -> {
                        // Third attempt resumes from byte 4 with 206 Partial Content
                        assertEquals("bytes=4-", req.header("Range"))
                        Response.Builder()
                            .request(req)
                            .protocol(Protocol.HTTP_1_1)
                            .code(206)
                            .message("Partial Content")
                            .header("Content-Range", "bytes 4-${fullApk.size - 1}/${fullApk.size}")
                            .header("Content-Length", restChunk.size.toString())
                            .body(restChunk.toResponseBody("application/octet-stream".toMediaType()))
                            .build()
                    }
                }
            }
            .build()

        val events = mutableListOf<com.example.data.ApkDownloadProgress>()
        val downloader = InAppApkDownloader(
            context = context,
            httpClient = flakyClient,
            retryDelayMs = { 0L }
        )
        val result = downloader.downloadApk(
            rawUrl = "https://github.com/Achiever10123/Chess/releases/download/v1.3/cooked.apk",
            expectedTotalBytes = fullApk.size.toLong()
        ) { p -> events.add(p) }

        assertTrue(result is ApkDownloadResult.Success)
        val success = result as ApkDownloadResult.Success
        assertEquals(fullApk.size.toLong(), success.bytesWritten)
        assertTrue(success.apkFile.readBytes().contentEquals(fullApk))
        assertEquals(3, attempt)
        assertEquals(listOf(null, "bytes=4-", "bytes=4-"), seenRanges)
        assertTrue(events.any { it.buffering && it.downloadedBytes == 4L })
        assertEquals(100, events.last().percent)
        assertFalse(events.last().buffering)
    }

    @Test
    fun `shared pgn extractor classifies headers, moves, chess com links, raw text, and rejects unsafe uris`() {
        val context = ApplicationProvider.getApplicationContext<Context>()

        val fullPgn = """
            Check this game out
            [Event "Live Chess"]
            [White "Alice"]
            [Black "Bob"]

            1. e4 e5 2. Nf3 Nc6 1-0
        """.trimIndent()
        val parsedPgn = SharedPgnExtractor.classify(fullPgn)
        assertTrue(parsedPgn is SharedPgnResult.PgnText)
        val pgnPayload = JSONObject(SharedPgnExtractor.toBridgePayload(parsedPgn!!))
        assertEquals("pgn", pgnPayload.getString("kind"))
        assertTrue(pgnPayload.getString("text").startsWith("[Event \"Live Chess\"]"))

        val bareMoves = SharedPgnExtractor.classify("Game from phone: 1. d4 d5 2. c4 e6 1/2-1/2")
        assertTrue(bareMoves is SharedPgnResult.PgnText)
        assertTrue((bareMoves as SharedPgnResult.PgnText).pgn.startsWith("1. d4 d5"))

        val link = SharedPgnExtractor.classify("https://www.chess.com/game/live/1234567890")
        assertTrue(link is SharedPgnResult.ChessComLink)
        val linkPayload = JSONObject(SharedPgnExtractor.toBridgePayload(link!!))
        assertEquals("link", linkPayload.getString("kind"))
        assertEquals("1234567890", linkPayload.getString("gameId"))

        val raw = SharedPgnExtractor.classify("Some chess note")
        assertTrue(raw is SharedPgnResult.RawText)
        assertEquals("text", JSONObject(SharedPgnExtractor.toBridgePayload(raw!!)).getString("kind"))

        assertEquals(null, SharedPgnExtractor.classify("   "))

        val fileIntent = Intent(Intent.ACTION_VIEW).apply {
            data = Uri.parse("file:///etc/passwd")
        }
        assertEquals(null, SharedPgnExtractor.extract(context, fileIntent))

        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, "1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#")
        }
        val fromIntent = SharedPgnExtractor.extract(context, sendIntent)
        assertTrue(fromIntent is SharedPgnResult.PgnText)
    }

    @Test
    fun `gemini coach service reports clear message when firebase is not initialized`() = runTest {
        val service = GeminiCoachService(
            isOnlineCheck = { true },
            isFirebaseReadyCheck = { false }
        )
        val result = service.streamAnalysis("Roast this game: 1. e4 e5 2. Ke2") {}
        assertTrue(result is AiResult.Error)
        assertEquals(GeminiCoachService.MISSING_FIREBASE_CONFIG_MESSAGE, (result as AiResult.Error).message)
    }

    @Test
    fun `sync forces fresh network headers and probes current utc month even when unlisted`() = runTest {
        val now = utcMillis(2026, Calendar.DECEMBER, 31)
        val seenCacheControls = mutableListOf<String?>()
        val seenPragmas = mutableListOf<String?>()
        val seenUrls = mutableListOf<String>()

        val client = OkHttpClient.Builder()
            .addInterceptor { chain ->
                val req = chain.request()
                seenCacheControls.add(req.header("Cache-Control"))
                seenPragmas.add(req.header("Pragma"))
                val url = req.url.toString()
                seenUrls.add(url)
                val body = when {
                    url.endsWith("/stats") -> """{"chess_rapid":{"last":{"rating":610}}}"""
                    url.endsWith("/games/archives") -> """{"archives":["https://api.chess.com/pub/player/alice/games/2026/11"]}"""
                    url.endsWith("/games/2026/11") -> """{"games":[{"uuid":"nov1"}]}"""
                    url.endsWith("/games/2026/12") -> """{"games":[{"uuid":"dec_fresh"}]}"""
                    else -> """{}"""
                }
                Response.Builder()
                    .request(req)
                    .protocol(Protocol.HTTP_1_1)
                    .code(200)
                    .message("OK")
                    .body(body.toResponseBody("application/json".toMediaType()))
                    .build()
            }
            .build()

        val result = ChessComSyncRepository(
            httpClient = client,
            isOnlineCheck = { true },
            clockMs = { now }
        ).sync("alice", utcMillis(2026, Calendar.DECEMBER, 20))

        assertTrue(result is SyncResult.Success)
        val archives = JSONArray((result as SyncResult.Success).archivesJsonArray)
        assertEquals(2, archives.length())
        assertTrue(seenUrls.any { it.endsWith("/games/2026/12") })
        assertTrue(seenCacheControls.all { it != null && it.contains("no-cache") && it.contains("no-store") })
        assertTrue(seenPragmas.all { it == "no-cache" })

        // Tolerate 404 when the speculative current UTC month archive has no games yet
        val noDecClient = OkHttpClient.Builder()
            .addInterceptor { chain ->
                val req = chain.request()
                val url = req.url.toString()
                val isDec = url.endsWith("/games/2026/12")
                val body = when {
                    url.endsWith("/stats") -> """{}"""
                    url.endsWith("/games/archives") -> """{"archives":["https://api.chess.com/pub/player/alice/games/2026/11"]}"""
                    url.endsWith("/games/2026/11") -> """{"games":[{"uuid":"nov1"}]}"""
                    else -> """{}"""
                }
                Response.Builder()
                    .request(req)
                    .protocol(Protocol.HTTP_1_1)
                    .code(if (isDec) 404 else 200)
                    .message(if (isDec) "Not Found" else "OK")
                    .body(body.toResponseBody("application/json".toMediaType()))
                    .build()
            }
            .build()

        val noDecResult = ChessComSyncRepository(
            httpClient = noDecClient,
            isOnlineCheck = { true },
            clockMs = { now }
        ).sync("alice", utcMillis(2026, Calendar.DECEMBER, 20))
        assertTrue(noDecResult is SyncResult.Success)
        val novOnly = JSONArray((noDecResult as SyncResult.Success).archivesJsonArray)
        assertEquals(1, novOnly.length())
        assertTrue(novOnly.getString(0).contains("nov1"))
    }

    @Test
    fun `manifest registers share target for plain text and chess pgn intents`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val pm = context.packageManager

        val sendText = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            `package` = context.packageName
        }
        assertTrue(pm.queryIntentActivities(sendText, 0).isNotEmpty())

        val sendPgn = Intent(Intent.ACTION_SEND).apply {
            type = "application/x-chess-pgn"
            `package` = context.packageName
        }
        assertTrue(pm.queryIntentActivities(sendPgn, 0).isNotEmpty())

        val viewPgn = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(Uri.parse("content://com.chess.share/game.pgn"), "application/vnd.chess-pgn")
            `package` = context.packageName
        }
        assertTrue(pm.queryIntentActivities(viewPgn, 0).isNotEmpty())
    }

    @Test
    fun `gemini coach service builds specific app check diagnostics`() {
        assertTrue(
            GeminiCoachService.buildAppCheckErrorMessage(
                state = AppCheckState.MISSING_SITE_KEY,
                isDebugBuild = false
            ).contains("recaptcha_site_key")
        )
        assertTrue(
            GeminiCoachService.buildAppCheckErrorMessage(
                state = AppCheckState.INIT_FAILED,
                initError = "boom",
                isDebugBuild = false
            ).contains("boom")
        )
        assertTrue(
            GeminiCoachService.buildAppCheckErrorMessage(
                state = AppCheckState.READY,
                isDebugBuild = true
            ).contains("debug token", ignoreCase = true)
        )
        assertTrue(
            GeminiCoachService.buildAppCheckErrorMessage(
                state = AppCheckState.READY,
                isDebugBuild = false
            ).contains("SHA-256")
        )
    }

    @Test
    fun `in-app apk downloader resumes saved partial file for the same URL on retry`() = runTest {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val updatesDir = java.io.File(context.cacheDir, "updates").apply { mkdirs() }
        val partFile = java.io.File(updatesDir, "cooked-chess-update.apk.part")
        val metaFile = java.io.File(updatesDir, "cooked-chess-update.apk.part.url")
        val fullApk = byteArrayOf(0x50, 0x4B, 0x03, 0x04, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26)
        val url = "https://github.com/Achiever10123/Chess/releases/download/v2.0/cooked.apk"
        partFile.writeBytes(fullApk.copyOfRange(0, 4))
        metaFile.writeText(url)

        val seenRanges = mutableListOf<String?>()
        val client = OkHttpClient.Builder()
            .addInterceptor { chain ->
                val req = chain.request()
                seenRanges.add(req.header("Range"))
                val rest = fullApk.copyOfRange(4, fullApk.size)
                Response.Builder()
                    .request(req)
                    .protocol(Protocol.HTTP_1_1)
                    .code(206)
                    .message("Partial Content")
                    .header("Content-Range", "bytes 4-${fullApk.size - 1}/${fullApk.size}")
                    .header("Content-Length", rest.size.toString())
                    .body(rest.toResponseBody("application/octet-stream".toMediaType()))
                    .build()
            }
            .build()

        val result = InAppApkDownloader(context, client, retryDelayMs = { 0L })
            .downloadApk(url, expectedTotalBytes = fullApk.size.toLong()) {}
        assertTrue(result is ApkDownloadResult.Success)
        assertEquals(listOf("bytes=4-"), seenRanges)
        assertTrue((result as ApkDownloadResult.Success).apkFile.readBytes().contentEquals(fullApk))
        assertFalse(metaFile.exists())
    }

    @Test
    fun `resource shrinker keep file preserves recaptcha_site_key for release builds`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val keepResId = context.resources.getIdentifier("keep", "raw", context.packageName)
        assertTrue("Missing res/raw/keep.xml", keepResId != 0)
        val keepXml = context.resources.openRawResource(keepResId).bufferedReader().use { it.readText() }
        assertTrue(keepXml.contains("@string/recaptcha_site_key"))

        val siteKeyResId = context.resources.getIdentifier("recaptcha_site_key", "string", context.packageName)
        assertTrue("Missing recaptcha_site_key string resource", siteKeyResId != 0)
        assertTrue(context.getString(siteKeyResId).isNotBlank())
    }
}
