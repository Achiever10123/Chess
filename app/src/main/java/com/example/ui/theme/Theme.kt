package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val CookedDarkColorScheme = darkColorScheme(
    primary = ChessAccentEmerald,
    onPrimary = ChessBgDark,
    secondary = ChessAccentGold,
    onSecondary = ChessBgDark,
    tertiary = ChessFeltLight,
    background = ChessBgDark,
    onBackground = ChessInkDark,
    surface = ChessBgDark,
    onSurface = ChessInkDark,
    surfaceVariant = ChessCardDark,
    onSurfaceVariant = ChessInkDark,
    error = ChessAccentCoral,
    onError = ChessBgDark
)

@Composable
fun CookedChessLabTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = CookedDarkColorScheme,
        typography = Typography,
        content = content
    )
}
