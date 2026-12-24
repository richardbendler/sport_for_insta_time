package com.richardbendler.sportforinstatime

import android.accessibilityservice.AccessibilityServiceInfo
import android.app.AppOpsManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.usage.UsageStatsManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.util.Base64
import java.io.ByteArrayOutputStream
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*
import com.richardbendler.sportforinstatime.R
import com.richardbendler.sportforinstatime.SickOverrideStore
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

class InstaControlModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val workoutNotificationChannelId = "workout_timer_channel"
  private val workoutNotificationId = 2002
  private var workoutNotificationManager: NotificationManager? = null

  override fun getName(): String = "InstaControl"

  @ReactMethod
  fun getInstalledApps(promise: Promise) {
    try {
      val pm = reactContext.packageManager
      val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      val activities = pm.queryIntentActivities(intent, 0)
      val packageMap = linkedMapOf<String, String>()
      for (resolveInfo in activities) {
        val activityInfo = resolveInfo.activityInfo ?: continue
        val packageName = activityInfo.packageName ?: continue
        if (packageName == reactContext.packageName) {
          continue
        }
        if (packageMap.containsKey(packageName)) {
          continue
        }
        val label = resolveInfo.loadLabel(pm)?.toString() ?: ""
        if (label.isBlank()) {
          continue
        }
        packageMap[packageName] = label
      }
      val resultList = packageMap.entries
        .map { mapOf("packageName" to it.key, "label" to it.value) }
        .toMutableList()
      resultList.sortBy { it["label"]?.lowercase(Locale.getDefault()) }
      val array = Arguments.createArray()
      for (entry in resultList) {
        val map = Arguments.createMap()
        map.putString("packageName", entry["packageName"])
        map.putString("label", entry["label"])
        array.pushMap(map)
      }
      promise.resolve(array)
    } catch (e: Exception) {
      promise.reject("INSTALLED_APPS_ERROR", e)
    }
  }

  @ReactMethod
  fun setBlockerHint(text: String?) {
    reactContext.getSharedPreferences("insta_control", Context.MODE_PRIVATE)
      .edit()
      .putString("blocker_sport_hint", text ?: "")
      .apply()
  }

  @ReactMethod
  fun getAppIcons(packageNames: ReadableArray, promise: Promise) {
    try {
      val pm = reactContext.packageManager
      val result = Arguments.createMap()
      val size = 96
      for (i in 0 until packageNames.size()) {
        val pkg = packageNames.getString(i) ?: continue
        try {
          val drawable = pm.getApplicationIcon(pkg)
          val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
          val canvas = Canvas(bitmap)
          drawable.setBounds(0, 0, size, size)
          drawable.draw(canvas)
          val out = ByteArrayOutputStream()
          bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
          result.putString(pkg, Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP))
          bitmap.recycle()
        } catch (_: Exception) {
        }
      }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("APP_ICONS_ERROR", e)
    }
  }

  @ReactMethod
  fun isAccessibilityEnabled(promise: Promise) {
    try {
      val manager =
        reactContext.getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
      val enabledServices =
        manager.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
      val serviceId = "${reactContext.packageName}/.InstaBlockerService"
      val enabled = enabledServices.any { it.id == serviceId }
      promise.resolve(enabled)
    } catch (e: Exception) {
      promise.reject("ACCESSIBILITY_CHECK_ERROR", e)
    }
  }

  @ReactMethod
  fun getServiceHealth(promise: Promise) {
    try {
      val component = ComponentName(reactContext, InstaBlockerService::class.java)
      val enabledSetting = Settings.Secure.getString(
        reactContext.contentResolver,
        Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
      ) ?: ""
      val enabledInSettings = enabledSetting.split(':').any {
        ComponentName.unflattenFromString(it) == component
      }
      val manager =
        reactContext.getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
      val serviceId = "${reactContext.packageName}/.InstaBlockerService"
      val bound = manager
        .getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
        .any { it.id == serviceId }
      val prefs = getPrefs()
      val controlledCount = try {
        JSONArray(prefs.getString("controlled_apps", "[]") ?: "[]").length()
      } catch (e: Exception) {
        -1
      }
      val map = Arguments.createMap()
      map.putDouble("now", System.currentTimeMillis().toDouble())
      map.putBoolean("enabledInSettings", enabledInSettings)
      map.putBoolean("bound", bound)
      map.putDouble("connectedAt", prefs.getLong(ServiceHealth.KEY_CONNECTED_AT, 0L).toDouble())
      map.putDouble("destroyedAt", prefs.getLong(ServiceHealth.KEY_DESTROYED_AT, 0L).toDouble())
      map.putDouble("heartbeatAt", prefs.getLong(ServiceHealth.KEY_HEARTBEAT_AT, 0L).toDouble())
      map.putString("lastError", prefs.getString(ServiceHealth.KEY_LAST_ERROR, null))
      map.putDouble("lastErrorAt", prefs.getLong(ServiceHealth.KEY_LAST_ERROR_AT, 0L).toDouble())
      map.putBoolean("overlayAttached", prefs.getBoolean(ServiceHealth.KEY_OVERLAY_ATTACHED, false))
      map.putBoolean("overlayVisible", prefs.getBoolean(ServiceHealth.KEY_OVERLAY_VISIBLE, false))
      map.putString("foregroundPackage", prefs.getString(ServiceHealth.KEY_FOREGROUND_PACKAGE, ""))
      map.putInt("controlledAppsCount", controlledCount)
      map.putBoolean("batteryOptimizationIgnored", isIgnoringBatteryOptimizationsInternal())
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("SERVICE_HEALTH_ERROR", e)
    }
  }

  private fun isIgnoringBatteryOptimizationsInternal(): Boolean {
    return try {
      val powerManager = reactContext.getSystemService(Context.POWER_SERVICE) as PowerManager
      powerManager.isIgnoringBatteryOptimizations(reactContext.packageName)
    } catch (e: Exception) {
      true
    }
  }

  @ReactMethod
  fun setAppLanguage(language: String?) {
    val prefs = getPrefs()
    if (language.isNullOrBlank()) {
      prefs.edit().remove("app_language").apply()
    } else {
      prefs.edit().putString("app_language", language).apply()
    }
  }

  @ReactMethod
  fun openAccessibilitySettings() {
    val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    reactContext.startActivity(intent)
  }

  @ReactMethod
  fun openUsageAccessSettings() {
    try {
      val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactContext.startActivity(intent)
    } catch (e: Exception) {
      val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
      fallback.data = android.net.Uri.parse("package:${reactContext.packageName}")
      fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactContext.startActivity(fallback)
    }
  }

  @ReactMethod
  fun isIgnoringBatteryOptimizations(promise: Promise) {
    try {
      val powerManager = reactContext.getSystemService(Context.POWER_SERVICE) as PowerManager
      promise.resolve(powerManager.isIgnoringBatteryOptimizations(reactContext.packageName))
    } catch (e: Exception) {
      promise.reject("BATTERY_OPTIMIZATION_CHECK_ERROR", e)
    }
  }

  @ReactMethod
  fun requestIgnoreBatteryOptimizations() {
    try {
      val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
      intent.data = android.net.Uri.parse("package:${reactContext.packageName}")
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactContext.startActivity(intent)
    } catch (e: Exception) {
      val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
      fallback.data = android.net.Uri.parse("package:${reactContext.packageName}")
      fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactContext.startActivity(fallback)
    }
  }

  @ReactMethod
  fun hasUsageAccess(promise: Promise) {
    try {
      val appOps = reactContext.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      val mode = appOps.checkOpNoThrow(
        AppOpsManager.OPSTR_GET_USAGE_STATS,
        android.os.Process.myUid(),
        reactContext.packageName
      )
      promise.resolve(mode == AppOpsManager.MODE_ALLOWED)
    } catch (e: Exception) {
      promise.reject("USAGE_ACCESS_CHECK_ERROR", e)
    }
  }

  @ReactMethod
  fun getAppUsageStats(promise: Promise) {
    try {
      val appOps = reactContext.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      val mode = appOps.checkOpNoThrow(
        AppOpsManager.OPSTR_GET_USAGE_STATS,
        android.os.Process.myUid(),
        reactContext.packageName
      )
      if (mode != AppOpsManager.MODE_ALLOWED) {
        promise.resolve(Arguments.createArray())
        return
      }
      val usageManager =
        reactContext.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val calendar = Calendar.getInstance()
      calendar.set(Calendar.HOUR_OF_DAY, 0)
      calendar.set(Calendar.MINUTE, 0)
      calendar.set(Calendar.SECOND, 0)
      calendar.set(Calendar.MILLISECOND, 0)
      val start = calendar.timeInMillis
      val end = System.currentTimeMillis()
      val stats = usageManager.queryUsageStats(
        UsageStatsManager.INTERVAL_DAILY,
        start,
        end
      )
      val array = Arguments.createArray()
      for (entry in stats) {
        val total = entry.totalTimeInForeground
        if (total <= 0) {
          continue
        }
        val map = Arguments.createMap()
        map.putString("packageName", entry.packageName)
        map.putDouble("totalTimeMs", total.toDouble())
        array.pushMap(map)
      }
      promise.resolve(array)
    } catch (e: Exception) {
      promise.reject("USAGE_STATS_ERROR", e)
    }
  }

  @ReactMethod
  fun setControlledApps(apps: ReadableArray) {
    val json = JSONArray()
    for (i in 0 until apps.size()) {
      val value = apps.getString(i)
      if (value != null) {
        json.put(value)
      }
    }
    val prefs = getPrefs()
    prefs.edit().putString("controlled_apps", json.toString()).apply()
  }

  @ReactMethod
  fun setDailyAllowanceSeconds(seconds: Int) {
    val prefs = getPrefs()
    val safeSeconds = if (seconds < 0) 0 else seconds
    prefs.edit().putInt("allowance_seconds", safeSeconds).apply()
  }

  @ReactMethod
  fun setDailyFreeMinutes(minutes: Int) {
    ScreenTimeStore.setDailyFreeMinutes(getPrefs(), minutes)
    OverallWidgetProvider.refreshAll(reactContext)
  }

  @ReactMethod
  fun setCreditSettings(enabled: Boolean, minutes: Int, maxPerDay: Int) {
    CreditStore.setSettings(getPrefs(), enabled, minutes, maxPerDay)
  }

  @ReactMethod
  fun setPrefaceDelaySeconds(seconds: Int) {
    val prefs = getPrefs()
    val safeSeconds = if (seconds < 0) 0 else seconds
    prefs.edit().putInt("preface_delay_seconds", safeSeconds).apply()
  }

  @ReactMethod
  fun setSickModeLimitMinutes(minutes: Int) {
    val prefs = getPrefs()
    SickOverrideStore.setDailyLimitMinutes(prefs, minutes)
  }

  @ReactMethod
  fun setGrayscaleRestrictedApps(enabled: Boolean) {
    val prefs = getPrefs()
    prefs.edit().putBoolean("grayscale_restricted_apps", enabled).apply()
  }

  @ReactMethod
  fun upsertScreenTimeEntry(
    entryId: String,
    sportId: String?,
    createdAt: Double,
    totalSeconds: Int
  ) {
    val prefs = getPrefs()
    ScreenTimeStore.upsertEntry(
      prefs,
      entryId,
      sportId,
      createdAt.toLong(),
      totalSeconds
    )
    OverallWidgetProvider.refreshAll(reactContext)
  }

  @ReactMethod
  fun removeScreenTimeEntry(entryId: String) {
    ScreenTimeStore.removeEntry(getPrefs(), entryId)
  }

  @ReactMethod
  fun clearScreenTimeEntriesForSport(sportId: String) {
    ScreenTimeStore.clearEntriesForSport(getPrefs(), sportId)
  }

  @ReactMethod
  fun clearAllScreenTimeEntries() {
    ScreenTimeStore.clearAllEntries(getPrefs())
  }

  @ReactMethod
  fun updateOverallWidgets() {
    OverallWidgetProvider.refreshAll(reactContext)
  }

  @ReactMethod
  fun setOverallWidgetData(remainingSeconds: Int, totalSeconds: Int, carryoverSeconds: Int) {
    val prefs = getWidgetPrefs()
    prefs.edit()
      .putInt("overall_remaining", remainingSeconds.coerceAtLeast(0))
      .putInt("overall_total", totalSeconds.coerceAtLeast(0))
      .putInt("overall_carryover", carryoverSeconds.coerceAtLeast(0))
      .apply()
    OverallWidgetProvider.refreshAll(reactContext)
  }

  @ReactMethod
  fun getUsageState(promise: Promise) {
    try {
      val prefs = getPrefs()
      val now = System.currentTimeMillis()
      ensureCreditInfo(prefs, now)
      val today = todayKey()
      val used = ScreenTimeStore.getUsedSecondsToday(prefs, now)
      val totals = ScreenTimeStore.getTotals(prefs, now)
      val breakdown = ScreenTimeStore.getBreakdown(prefs, now)
      val byApp = ScreenTimeStore.getUsedByAppToday(prefs, now)
      val map = Arguments.createMap()
      map.putInt("remainingSeconds", totals.remainingSeconds)
      map.putInt("usedSeconds", used)
      map.putString("day", today)
      map.putInt("carryoverSeconds", breakdown.carryoverSeconds)
      map.putInt("entryCount", totals.entryCount)
      val bySport = Arguments.createMap()
      totals.remainingBySport.forEach { (sportKey, value) ->
        bySport.putInt(sportKey, value)
      }
      map.putMap("remainingBySport", bySport)
      val byAppMap = Arguments.createMap()
      byApp.forEach { (pkg, seconds) ->
        byAppMap.putInt(pkg, seconds)
      }
      map.putMap("usedByApp", byAppMap)
      val creditMultiplier = CreditStore.getCreditMultiplier(prefs)
      map.putDouble("creditPenaltyMultiplier", creditMultiplier.toDouble())
      val lockExpiresAt = CreditStore.getCreditLockExpiresAt(prefs, now)
      map.putDouble("creditLockExpiresAt", lockExpiresAt.toDouble())
      map.putInt("creditsToday", CreditStore.getCreditsTakenToday(prefs, now))
      val creditHistory = Arguments.createArray()
      CreditStore.getHistory(prefs).forEach { record ->
        val item = Arguments.createMap()
        item.putDouble("ts", record.ts.toDouble())
        item.putInt("minutes", record.minutes)
        creditHistory.pushMap(item)
      }
      map.putArray("creditHistory", creditHistory)
      OverallWidgetProvider.refreshAll(reactContext)
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("USAGE_STATE_ERROR", e)
    }
  }

  private fun ensureCreditInfo(prefs: SharedPreferences, now: Long) {
    val entryId = CreditStore.getCreditEntryId(prefs) ?: return
    val entry = ScreenTimeStore.getEntryById(prefs, now, entryId)
    if (entry == null || entry.remainingSeconds <= 0) {
      CreditStore.clearCreditInfo(prefs)
    }
  }

  @ReactMethod
  fun getScreenTimeEntries(promise: Promise) {
    try {
      val prefs = getPrefs()
      val now = System.currentTimeMillis()
      val entries = ScreenTimeStore.getEntries(prefs, now)
      val list = Arguments.createArray()
      entries.forEach { entry ->
      val map = Arguments.createMap()
      map.putString("id", entry.id)
      map.putString("sportId", entry.sportId ?: "")
      map.putDouble("createdAt", entry.createdAt.toDouble())
      map.putDouble("lastDecayAt", entry.lastDecayAt.toDouble())
      map.putInt("remainingSeconds", entry.remainingSeconds)
      map.putInt("originalSeconds", entry.originalSeconds)
      map.putInt("decayCount", entry.decayCount)
      list.pushMap(map)
    }
      promise.resolve(list)
    } catch (e: Exception) {
      promise.reject("SCREEN_TIME_ENTRIES_ERROR", e)
    }
  }

  @ReactMethod
  fun requestPinWidget(sportId: String, sportName: String, promise: Promise) {
    try {
      val manager = AppWidgetManager.getInstance(reactContext)
      val isOverall = sportId == "overall"
      val provider = if (isOverall) {
        ComponentName(reactContext, OverallWidgetProvider::class.java)
      } else {
        ComponentName(reactContext, SportWidgetProvider::class.java)
      }
      val supported = manager.isRequestPinAppWidgetSupported
      if (!supported) {
        promise.resolve(false)
        return
      }
      if (!isOverall) {
        val prefs = getWidgetPrefs()
        prefs.edit()
          .putString("pending_sport_id", sportId)
          .putString("pending_sport_name", sportName)
          .putString("last_widget_sport_id", sportId)
          .putString("last_widget_sport_name", sportName)
          .putLong("last_widget_request_time", System.currentTimeMillis())
          .apply()
      }
      val requested = manager.requestPinAppWidget(provider, null, null)
      promise.resolve(requested)
    } catch (e: Exception) {
      promise.reject("WIDGET_PIN_ERROR", e)
    }
  }

  @ReactMethod
  fun setWidgetSportData(
    sportId: String,
    title: String,
    value: String,
    screenTime: String,
    screenLabel: String,
    icon: String
  ) {
    val prefs = getWidgetPrefs()
    prefs.edit()
      .putString("${sportId}_title", title)
      .putString("${sportId}_value", value)
      .putString("${sportId}_screen", screenTime)
      .putString("${sportId}_screen_label", screenLabel)
      .putString("${sportId}_icon", icon)
      .apply()
  }

  @ReactMethod
  fun updateWidgets() {
    val manager = AppWidgetManager.getInstance(reactContext)
    val provider = ComponentName(reactContext, SportWidgetProvider::class.java)
    val ids = manager.getAppWidgetIds(provider)
    ids.forEach { id ->
      SportWidgetProvider.updateAppWidget(reactContext, manager, id)
    }
    OverallWidgetProvider.refreshAll(reactContext)
  }

  private fun getPrefs() =
    reactContext.getSharedPreferences("insta_control", Context.MODE_PRIVATE)

  private fun getWidgetPrefs() =
    reactContext.getSharedPreferences("widget_data", Context.MODE_PRIVATE)

  private fun todayKey(): String {
    val formatter = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    return formatter.format(Date())
  }

  @ReactMethod
  fun showWorkoutNotification(title: String?, message: String?) {
    if (Build.VERSION.SDK_INT >= 33) {
      val status = ContextCompat.checkSelfPermission(
        reactContext,
        "android.permission.POST_NOTIFICATIONS"
      )
      if (status != PackageManager.PERMISSION_GRANTED) {
        return
      }
    }
    val manager = getWorkoutNotificationManager()
    val notification = NotificationCompat.Builder(
      reactContext,
      workoutNotificationChannelId
    )
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title ?: reactContext.getString(R.string.app_name))
      .setContentText(message ?: "")
      .setOnlyAlertOnce(true)
      .setOngoing(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .build()
    manager.notify(workoutNotificationId, notification)
  }

  @ReactMethod
  fun clearWorkoutNotification() {
    getWorkoutNotificationManager().cancel(workoutNotificationId)
  }

  @ReactMethod
  fun setWorkoutOverlayState(
    running: Boolean,
    visible: Boolean,
    sportId: String?,
    sportLabel: String?,
    startTs: Double
  ) {
    val prefs = getPrefs()
    val editor = prefs.edit()
    editor.putBoolean("workout_overlay_running", running)
    editor.putBoolean("workout_overlay_visible", visible)
    if (running) {
      if (!sportId.isNullOrBlank()) {
        editor.putString("workout_overlay_sport_id", sportId)
      }
      if (!sportLabel.isNullOrBlank()) {
        editor.putString("workout_overlay_sport_label", sportLabel)
      }
      if (startTs > 0) {
        editor.putLong("workout_overlay_start_ts", startTs.toLong())
      }
    } else {
      editor.remove("workout_overlay_sport_id")
      editor.remove("workout_overlay_sport_label")
      editor.remove("workout_overlay_start_ts")
      editor.remove("workout_overlay_visible")
    }
    editor.apply()
  }

  @ReactMethod
  fun getAndClearWorkoutOverlayOpenSportId(promise: Promise) {
    try {
      val prefs = getPrefs()
      val sportId = prefs.getString("workout_overlay_open_sport_id", null)
      if (sportId != null) {
        prefs.edit().remove("workout_overlay_open_sport_id").apply()
      }
      promise.resolve(sportId)
    } catch (e: Exception) {
      promise.reject("WORKOUT_OVERLAY_OPEN_ERROR", e)
    }
  }

  private fun getWorkoutNotificationManager(): NotificationManager {
    val manager = workoutNotificationManager
      ?: (reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).also {
        workoutNotificationManager = it
      }
    ensureWorkoutNotificationChannel(manager)
    return manager
  }

  private fun ensureWorkoutNotificationChannel(manager: NotificationManager) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }
    if (manager.getNotificationChannel(workoutNotificationChannelId) != null) {
      return
    }
    val channel = NotificationChannel(
      workoutNotificationChannelId,
      "Workout timer",
      NotificationManager.IMPORTANCE_LOW
    )
    channel.setSound(null, null)
    channel.enableVibration(false)
    channel.setShowBadge(false)
    manager.createNotificationChannel(channel)
  }
}
