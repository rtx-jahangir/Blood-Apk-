# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
-keepclassmembers class * {
   @android.webkit.JavascriptInterface <methods>;
}

# Capacitor Core & Plugin reflection rules for R8/ProGuard release minification
-keep class com.getcapacitor.** { *; }
-keep class * extends com.getcapacitor.Plugin { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keepclassmembers class * {
    @com.getcapacitor.annotation.CapacitorPlugin <init>(...);
}
-dontwarn com.getcapacitor.**
-keepattributes Signature,InnerClasses,EnclosingMethod,RuntimeVisibleAnnotations
