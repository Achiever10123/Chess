# Keep WebView JavaScript bridge methods intact under R8 shrinking/obfuscation.
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.example.bridge.CookedChessBridge { *; }

# Preserve generics, annotations, and line numbers for reliable crash diagnostics.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-keep class com.example.BuildConfig { *; }
