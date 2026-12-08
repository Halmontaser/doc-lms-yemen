package com.lmsyemen.expo

import android.content.pm.ActivityInfo
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.os.Build
import android.webkit.WebView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class WebViewCheckerModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val MIN_REQUIRED_WEBVIEW_MAJOR = 105
  }

  override fun getName(): String = "WebViewChecker"

  @Suppress("DEPRECATION")
  private fun findFallbackPackageInfo(pm: PackageManager): PackageInfo? {
    val candidates = listOf(
      "com.google.android.webview",
      "com.android.webview",
      "com.android.chrome"
    )
    for (pkg in candidates) {
      try {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          pm.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0))
        } else {
          pm.getPackageInfo(pkg, 0)
        }
      } catch (_: PackageManager.NameNotFoundException) {
        // Try next candidate
      } catch (_: Exception) {
        // Ignore unexpected lookup errors
      }
    }
    return null
  }

  @ReactMethod
  fun getWebViewInfo(promise: Promise) {
    try {
      val context = reactApplicationContext
      var pkgInfo: PackageInfo? = null

      try {
        pkgInfo = WebViewCompat.getCurrentWebViewPackage(context)
      } catch (_: Throwable) {
        pkgInfo = null
      }

      if (pkgInfo == null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        try {
          pkgInfo = WebView.getCurrentWebViewPackage()
        } catch (_: Throwable) {
          pkgInfo = null
        }
      }

      if (pkgInfo == null) {
        pkgInfo = findFallbackPackageInfo(context.packageManager)
      }

      val packageName = pkgInfo?.packageName ?: "unknown"
      val versionName = pkgInfo?.versionName ?: ""
      val majorVersion = versionName
        .trim()
        .split(".")
        .firstOrNull()
        ?.filter { it.isDigit() }
        ?.toIntOrNull() ?: 0

      val needsUpdate = majorVersion in 1 until MIN_REQUIRED_WEBVIEW_MAJOR

      val result = Arguments.createMap().apply {
        putString("packageName", packageName)
        putString("versionName", versionName)
        putInt("majorVersion", majorVersion)
        putInt("minRequiredMajor", MIN_REQUIRED_WEBVIEW_MAJOR)
        putBoolean("needsUpdate", needsUpdate)
        putInt("androidApiLevel", Build.VERSION.SDK_INT)
      }
      promise.resolve(result)
    } catch (e: Exception) {
      val fallback = Arguments.createMap().apply {
        putString("packageName", "unknown")
        putString("versionName", "")
        putInt("majorVersion", 0)
        putInt("minRequiredMajor", MIN_REQUIRED_WEBVIEW_MAJOR)
        putBoolean("needsUpdate", false)
        putInt("androidApiLevel", Build.VERSION.SDK_INT)
      }
      promise.resolve(fallback)
    }
  }

  /**
   * Forces Android Activity screen orientation & optional sticky immersive bars
   * without restarting MainActivity or reloading the embedded WebView.
   */
  @ReactMethod
  fun setOrientation(mode: String, immersive: Boolean, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }
    activity.runOnUiThread {
      try {
        if (activity.isFinishing || activity.isDestroyed) {
          promise.resolve(false)
          return@runOnUiThread
        }

        activity.requestedOrientation = when (mode.lowercase()) {
          "landscape" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
          "portrait" -> ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
          else -> ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }

        val window = activity.window
        val decorView = window?.decorView
        if (window != null && decorView != null) {
          WindowCompat.setDecorFitsSystemWindows(window, !immersive)
          val controller = WindowInsetsControllerCompat(window, decorView)
          if (immersive) {
            controller.systemBarsBehavior =
              WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.systemBars())
          } else {
            controller.systemBarsBehavior =
              WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
            controller.show(WindowInsetsCompat.Type.systemBars())
          }
        }
        promise.resolve(true)
      } catch (_: Exception) {
        promise.resolve(false)
      }
    }
  }
}
