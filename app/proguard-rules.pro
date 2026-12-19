# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# Giữ nguyên các model dữ liệu Firestore & enum để tránh lỗi serialization khi bật R8/ProGuard
-keep class com.example.shopbansach.data.model.** { *; }
-keepclassmembers class com.example.shopbansach.data.model.** { *; }
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Cloudinary SDK
-keep class com.cloudinary.** { *; }
-dontwarn com.cloudinary.**