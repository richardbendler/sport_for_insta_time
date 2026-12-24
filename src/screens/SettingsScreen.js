import {
  Pressable,
  SafeAreaView,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import {
  styles,
} from "../styles";
import {
  isAndroid,
} from "../../platform";
import {
  CREDIT_GOALS,
  CREDIT_MAX_PER_DAY_MAX,
  CREDIT_MINUTES_OPTIONS,
  DEFAULT_SETTINGS,
  InstaControl,
  SERVICE_ISSUE_TEXT_KEYS,
  iosScreenTimeEnabled,
} from "../core/config";
import {
  COLORS,
} from "../theme";
import {
  SET_FACTOR_DEFAULT_TARGET_SECONDS,
  SET_FACTOR_MIN_REFERENCE_SETS,
} from "../core/rewards";
import {
  formatScreenTime,
} from "../core/format";
import React from "react";

export default function renderSettingsScreen(ctx) {
  const {
    WidgetGlyph,
    accessibilityMissing,
    appTitle,
    batteryOptimizationMissing,
    clearAllStats,
    confirmAction,
    creditSettings,
    creditStats,
    dailyFreeMinutes,
    language,
    notificationStatusText,
    openAppsSettings,
    openBatteryOptimizationSettings,
    openDailyFreeSettings,
    openFeedbackEmail,
    openNotificationSettings,
    openPrefaceSettings,
    openSetTargetSettings,
    openSickLimitSettings,
    openUsageAccessSettings,
    renderMainNav,
    renderStepper,
    renderTutorialHeaderButton,
    requestAccessibilityAccess,
    requestWidgetPin,
    resetAllData,
    screenTimeFeaturesEnabled,
    scrollViewRef,
    serviceHealth,
    serviceIssue,
    setAppLanguage,
    setScreenReference,
    setSettingsMoreOpen,
    setSettingsStatusOpen,
    setShowLanguageMenu,
    settings,
    settingsAllGood,
    settingsMoreOpen,
    settingsStatusOpen,
    showLanguageMenu,
    showNotificationAction,
    t,
    toggleExperimentalFeatures,
    toggleGrayscaleRestrictedApps,
    tutorialAccessibilityPermissionRef,
    tutorialAppsButtonRef,
    tutorialSettingsCardRef,
    tutorialUsagePermissionRef,
    updateCreditSettings,
    usageAccessMissing,
  } = ctx;
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerTitleBlock}>
              <View style={styles.titleWrap}>
                <Text style={styles.title}>{appTitle}</Text>
                <View style={styles.titleDecoration} />
              </View>
              <Text style={styles.subtitle}>{t("menu.settings")}</Text>
            </View>
            {renderTutorialHeaderButton()}
          </View>
          {renderMainNav("settings")}
          <Pressable
            style={[
              styles.statusLine,
              settingsAllGood ? styles.statusLineOk : styles.statusLineWarn,
            ]}
            onPress={() => setSettingsStatusOpen((prev) => !prev)}
          >
            <Text style={styles.statusLineText}>
              {settingsAllGood
                ? t("label.statusAllGood")
                : t("label.statusSomethingMissing")}
            </Text>
            <Text style={styles.statusLineLink}>
              {settingsStatusOpen ? t("label.hideDetails") : t("label.showDetails")}
            </Text>
          </Pressable>
          {settingsStatusOpen ? (
            <>
          <View style={styles.infoCard}>
            {isAndroid ? (
              <>
                <Text style={styles.helperText}>
                  {t("label.accessibilityTitle")}:{" "}
                  {accessibilityMissing
                    ? t("label.accessibilityMissing")
                    : t("label.accessibilityActive")}
                </Text>
                <Text style={styles.helperText}>
                  {t("label.usageAccessTitle")}:{" "}
                  {usageAccessMissing
                    ? t("label.usageAccessMissing")
                    : t("label.usageAccessActive")}
                </Text>
                <Text style={styles.helperText}>
                  {t("label.batteryOptimizationTitle")}:{" "}
                  {batteryOptimizationMissing
                    ? t("label.batteryOptimizationMissing")
                    : t("label.batteryOptimizationActive")}
                </Text>
                {serviceHealth && (serviceHealth.bound || serviceIssue) ? (
                  <Text style={styles.helperText}>
                    {t("label.serviceStatusTitle")}:{" "}
                    {serviceIssue
                      ? t(SERVICE_ISSUE_TEXT_KEYS[serviceIssue])
                      : t("label.serviceStatusOk")}
                  </Text>
                ) : null}
                {accessibilityMissing ? (
                  <Pressable
                    ref={tutorialAccessibilityPermissionRef}
                    style={styles.permissionActionButton}
                    onPress={requestAccessibilityAccess}
                  >
                    <Text style={styles.permissionActionButtonText}>
                      {t("label.accessibilityDisclosureConfirm")}
                    </Text>
                  </Pressable>
                ) : null}
                {usageAccessMissing ? (
                  <Pressable
                    ref={tutorialUsagePermissionRef}
                    style={styles.permissionActionButton}
                    onPress={openUsageAccessSettings}
                  >
                    <Text style={styles.permissionActionButtonText}>
                      {t("label.openUsageAccess")}
                    </Text>
                  </Pressable>
                ) : null}
                {batteryOptimizationMissing ? (
                  <Pressable
                    style={styles.permissionActionButton}
                    onPress={openBatteryOptimizationSettings}
                  >
                    <Text style={styles.permissionActionButtonText}>
                      {t("label.openBatteryOptimization")}
                    </Text>
                  </Pressable>
                ) : null}
                <Text style={styles.helperText}>
                  {t("label.batteryOptimizationHint")}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.helperText}>
                  {t("label.notificationsTitle")}: {notificationStatusText}
                </Text>
                {showNotificationAction ? (
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={openNotificationSettings}
                  >
                    <Text style={styles.secondaryButtonText}>
                      {t("label.notificationsButton")}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
            </>
          ) : null}
          <Text style={styles.settingsGroupTitle}>{t("label.settingsGroupTime")}</Text>
          {screenTimeFeaturesEnabled && InstaControl?.setDailyFreeMinutes ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.dailyFreeTitle")}
              </Text>
              <View style={styles.infoCard}>
                <Text style={styles.helperText}>
                  {t("label.dailyFreeSubtitle", { minutes: dailyFreeMinutes })}
                </Text>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openDailyFreeSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.sickModeLimitAction")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
          {isAndroid ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.creditSettingsTitle")}
              </Text>
              <View style={styles.infoCard}>
                <View style={styles.settingsSwitchRow}>
                  <Text style={styles.settingsSwitchLabel}>
                    {t("label.creditEnabled")}
                  </Text>
                  <Switch
                    value={creditSettings.enabled}
                    onValueChange={(value) =>
                      updateCreditSettings({ creditEnabled: value })
                    }
                    trackColor={{
                      true: "rgba(245, 158, 11, 0.4)",
                      false: "rgba(148, 163, 184, 0.2)",
                    }}
                    thumbColor={creditSettings.enabled ? COLORS.accent : "#f4f3f4"}
                  />
                </View>
                {creditSettings.enabled ? (
                  <>
                    <View style={styles.creditSettingRow}>
                      <Text style={styles.settingsSwitchLabel}>
                        {t("label.creditMinutesPerCredit")}
                      </Text>
                      {renderStepper(
                        `${creditSettings.minutes} min`,
                        () =>
                          updateCreditSettings({
                            creditMinutes: CREDIT_MINUTES_OPTIONS[CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes) - 1],
                          }),
                        () =>
                          updateCreditSettings({
                            creditMinutes: CREDIT_MINUTES_OPTIONS[CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes) + 1],
                          }),
                        CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes) > 0,
                        CREDIT_MINUTES_OPTIONS.indexOf(creditSettings.minutes) < CREDIT_MINUTES_OPTIONS.length - 1
                      )}
                    </View>
                    <View style={styles.creditSettingRow}>
                      <Text style={styles.settingsSwitchLabel}>
                        {t("label.creditMaxPerDay")}
                      </Text>
                      {renderStepper(
                        `${creditSettings.maxPerDay}×`,
                        () =>
                          updateCreditSettings({
                            creditMaxPerDay: creditSettings.maxPerDay - 1,
                          }),
                        () =>
                          updateCreditSettings({
                            creditMaxPerDay: creditSettings.maxPerDay + 1,
                          }),
                        creditSettings.maxPerDay > 1,
                        creditSettings.maxPerDay < CREDIT_MAX_PER_DAY_MAX
                      )}
                    </View>
                  </>
                ) : null}
                <Text style={styles.helperText}>
                  {t("label.creditUsageSummary", {
                    count: creditStats.creditCount,
                    minutes: Math.round(creditStats.creditSeconds / 60),
                  })}
                </Text>
                <Text style={[styles.settingsSwitchLabel, styles.creditGoalTitle]}>
                  {t("label.creditGoalTitle")}
                </Text>
                {CREDIT_GOALS.map((goal) => {
                  const active = creditSettings.goal === goal;
                  return (
                    <Pressable
                      key={goal}
                      style={[styles.creditGoalOption, active && styles.creditGoalOptionActive]}
                      onPress={() => updateCreditSettings({ creditGoal: goal })}
                    >
                      <Text
                        style={[
                          styles.creditGoalOptionTitle,
                          active && styles.creditGoalOptionTitleActive,
                        ]}
                      >
                        {active ? "\u25CF " : "\u25CB "}
                        {t(`label.creditGoal_${goal}`)}
                      </Text>
                      <Text style={styles.creditGoalOptionText}>
                        {t(`label.creditGoal_${goal}_hint`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}
          {screenTimeFeaturesEnabled ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.setTargetTitle")}
              </Text>
              <View style={styles.infoCard}>
                <Text style={styles.helperText}>
                  {setScreenReference.count >= SET_FACTOR_MIN_REFERENCE_SETS
                    ? t("label.setTargetAverage", {
                        average: formatScreenTime(setScreenReference.average),
                        count: setScreenReference.count,
                      })
                    : t("label.setTargetAverageMissing", {
                        target: formatScreenTime(SET_FACTOR_DEFAULT_TARGET_SECONDS),
                      })}
                </Text>
                <Text style={styles.helperText}>
                  {Number(settings.setTargetSeconds) > 0
                    ? t("label.setTargetCustom", {
                        target: formatScreenTime(settings.setTargetSeconds),
                      })
                    : t("label.setTargetAuto")}
                </Text>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openSetTargetSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.setTargetAction")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
          <Text style={styles.settingsGroupTitle}>{t("label.settingsGroupLock")}</Text>
          {isAndroid || iosScreenTimeEnabled ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>{t("label.apps")}</Text>
              <View style={styles.infoCard}>
                <Pressable
                  ref={tutorialAppsButtonRef}
                  style={styles.secondaryButton}
                  onPress={openAppsSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.openApps")}
                  </Text>
                </Pressable>
                {isAndroid ? (
                  <>
                    <View style={styles.settingsSwitchRow}>
                      <Text style={styles.settingsSwitchLabel}>
                        {t("label.grayscaleRestrictedApps")}
                      </Text>
                      <Switch
                        value={!!settings.grayscaleRestrictedApps}
                        onValueChange={toggleGrayscaleRestrictedApps}
                        trackColor={{
                          true: "rgba(245, 158, 11, 0.4)",
                          false: "rgba(148, 163, 184, 0.2)",
                        }}
                        thumbColor={
                          settings.grayscaleRestrictedApps ? COLORS.accent : "#f4f3f4"
                        }
                      />
                    </View>
                    <Text style={styles.helperText}>
                      {t("label.grayscaleRestrictedAppsHint")}
                    </Text>
                  </>
                ) : null}
              </View>
            </>
          ) : null}
          {screenTimeFeaturesEnabled && isAndroid ? (
            <>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.prefaceSettings")}
              </Text>
              <View style={styles.infoCard}>
                <Text style={styles.helperText}>
                  {t("label.prefaceDelay")}: {settings.prefaceDelaySeconds} s
                </Text>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openPrefaceSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.prefaceSettings")}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.settingsDivider} />
              <Text style={styles.settingsSectionTitle}>
                {t("label.sickModeSection")}
              </Text>
              <View style={styles.infoCard}>
                <Text style={styles.helperText}>
                  {t("label.sickModeLimitSubtitle", {
                    minutes:
                      Number.isFinite(settings.sickModeDailyMinutes) &&
                      settings.sickModeDailyMinutes > 0
                        ? settings.sickModeDailyMinutes
                        : DEFAULT_SETTINGS.sickModeDailyMinutes,
                  })}
                </Text>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openSickLimitSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.sickModeLimitAction")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
          <Text style={styles.settingsGroupTitle}>{t("label.settingsGroupApp")}</Text>
          <Text style={styles.settingsSectionTitle}>{t("menu.language")}</Text>
            <View style={styles.infoCard} ref={tutorialSettingsCardRef}>
              <View style={styles.languageWrap}>
                {showLanguageMenu ? (
                  <View style={styles.languageMenu}>
                  <Text style={styles.languageTitle}>{t("menu.language")}</Text>
                  {["de", "en", "es", "fr"].map((code) => {
                    const isActive = code === language;
                    return (
                      <Pressable
                        key={code}
                        style={[
                          styles.languageOption,
                          isActive && styles.languageOptionActive,
                        ]}
                        onPress={() => setAppLanguage(code)}
                      >
                        <Text
                          style={[
                            styles.languageOptionText,
                            isActive && styles.languageOptionTextActive,
                          ]}
                        >
                          {t(`language.${code}`)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              <Pressable
                style={styles.languageButton}
                onPress={() => setShowLanguageMenu((prev) => !prev)}
              >
                <Text style={styles.languageButtonText}>
                  {t("label.changeLanguage")}
                </Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.settingsDivider} />
          <Text style={styles.settingsSectionTitle}>
            {t("label.notificationsTitle")}
          </Text>
          <View style={styles.infoCard}>
            <Text style={styles.helperText}>
              {t("label.notificationsReason")}
            </Text>
            <Text style={styles.helperText}>
              {t("label.status")}: {notificationStatusText}
            </Text>
            {showNotificationAction ? (
                <Pressable
                  style={styles.secondaryButton}
                  onPress={openNotificationSettings}
                >
                  <Text style={styles.secondaryButtonText}>
                    {t("label.notificationsButton")}
                  </Text>
                </Pressable>
              ) : null}
          </View>
          {isAndroid ? (
            <>
            <View style={styles.settingsDivider} />
            <Text style={styles.settingsSectionTitle}>
              {t("label.widgets")}
            </Text>
            <View style={styles.infoCard}>
              <Text style={styles.helperText}>{t("label.widgetOverall")}</Text>
              <Pressable
                style={[styles.secondaryButton, styles.widgetButton]}
                onPress={() =>
                  requestWidgetPin("overall", t("label.todayScreenTime"))
                }
              >
                <View style={styles.widgetButtonContent}>
                  <WidgetGlyph color={COLORS.text} />
                  <Text
                    style={[styles.secondaryButtonText, styles.widgetButtonText]}
                  >
                    {t("label.widgetOverall")}
                  </Text>
                </View>
              </Pressable>
            </View>
            </>
          ) : null}
          <Pressable
            style={[styles.feedbackButton, styles.feedbackButtonBelowNav]}
            onPress={openFeedbackEmail}
          >
            <Text style={styles.feedbackButtonText}>
              {t("label.sendFeedback")}
            </Text>
          </Pressable>
          <Pressable
            style={styles.moreToggle}
            onPress={() => setSettingsMoreOpen((prev) => !prev)}
          >
            <Text style={styles.moreToggleText}>
              {t("label.settingsMore")} {settingsMoreOpen ? "−" : "+"}
            </Text>
          </Pressable>
          {settingsMoreOpen ? (
            <>
            <View style={styles.settingsDivider} />
          <Text style={styles.settingsSectionTitle}>
            {t("label.sectionData")}
          </Text>
          <View style={styles.infoCard}>
            <Text style={styles.helperText}>{t("label.resetDataHint")}</Text>
            <Pressable
              style={styles.resetDataButton}
              onPress={() =>
                confirmAction(t("label.confirmResetData"), resetAllData)
              }
            >
              <Text style={styles.deleteAllText}>{t("label.resetData")}</Text>
            </Pressable>
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.helperText}>{t("label.deleteAllEntriesHint")}</Text>
            <Pressable
              style={styles.resetDataButton}
              onPress={() =>
                confirmAction(t("label.confirmDeleteAllGlobal"), clearAllStats)
              }
            >
              <Text style={styles.deleteAllText}>
                {t("label.deleteAllEntriesGlobal")}
              </Text>
            </Pressable>
          </View>
          <View style={styles.settingsDivider} />
          <Text style={styles.settingsSectionTitle}>
            {t("label.experimentalFeaturesTitle")}
          </Text>
          <View style={styles.infoCard}>
            <Text style={styles.warningText}>
              {t("label.experimentalFeaturesWarning")}
            </Text>
            <View style={styles.settingsSwitchRow}>
              <Text style={styles.settingsSwitchLabel}>
                {t("label.experimentalFeaturesToggle")}
              </Text>
              <Switch
                value={!!settings.experimentalFeaturesEnabled}
                onValueChange={toggleExperimentalFeatures}
                trackColor={{
                  true: "rgba(245, 158, 11, 0.4)",
                  false: "rgba(148, 163, 184, 0.2)",
                }}
                thumbColor={
                  settings.experimentalFeaturesEnabled
                    ? COLORS.accent
                    : "#f4f3f4"
                }
              />
            </View>
          </View>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    );
}
