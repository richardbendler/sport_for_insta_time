import {
  formatScreenTime,
  formatWeightValue,
} from "../core/format";
import {
  getRollingStats,
  getRollingWeightTotal,
  screenSecondsForEntry,
} from "../core/rewards";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  styles,
} from "../styles";
import {
  SERVICE_ISSUE_TEXT_KEYS,
  iosScreenTimeEnabled,
} from "../core/config";
import {
  COLORS,
} from "../theme";
import {
  isAndroid,
} from "../../platform";
import React from "react";

export default function renderHomeScreen(ctx) {
  const {
    ActionGlyph,
    WidgetGlyph,
    accessibilityMissing,
    activeSports,
    appTitle,
    batteryOptimizationMissing,
    canDeleteSport,
    confirmAction,
    filteredHiddenSports,
    getSportLabel,
    handleDeleteSport,
    handleHideSport,
    handleHomeScroll,
    handleSelectSport,
    homeEditMode,
    homeScrollRef,
    iosScreenTimeSetupNeeded,
    logs,
    moveSport,
    openAccessibilitySettingsDirect,
    openBatteryOptimizationSettings,
    openScreenTimeDetails,
    openSportModal,
    openUsageAccessSettings,
    refreshMainPermissions,
    renderAccessibilityDisclosureModal,
    repsShort,
    requestAccessibilityAccess,
    requestWidgetPin,
    rollingEarnedSeconds,
    safeAreaInsets,
    screenTimeFeaturesEnabled,
    scrollViewRef,
    serviceIssue,
    setCategoriesModalOpen,
    setHomeEditMode,
    setIsAppsSettingsOpen,
    setShowHidden,
    setStatsSportId,
    settings,
    showGettingStartedBlock,
    showHidden,
    sportLastUsageMap,
    streakDays,
    t,
    totalRemainingSeconds,
    tutorialAddSportRef,
    tutorialFirstSportRef,
    tutorialScreenTimeRef,
    tutorialSportId,
    usageAccessMissing,
    usageState,
    weeklyReview,
  } = ctx;
const homeLockedAppsCount = (settings.controlledApps || []).length;
  const homeSports = activeSports;
  const homeLastSport = (() => {
    let best = homeSports[0] || null;
    let bestTs = 0;
    homeSports.forEach((sport) => {
      const ts = sportLastUsageMap.get(sport.id) || 0;
      if (ts > bestTs) {
        best = sport;
        bestTs = ts;
      }
    });
    return best;
  })();
  const homeRewardLabel = (sport) => {
    if (sport.type === "reps" && !sport.weightExercise) {
      return t("label.rewardPerRepShort", {
        time: formatScreenTime(screenSecondsForEntry(sport, { reps: 1 })),
      });
    }
    if (sport.type === "time") {
      return t("label.rewardPerMinuteShort", {
        time: formatScreenTime(screenSecondsForEntry(sport, { seconds: 60 })),
      });
    }
    return t("label.rewardLabel");
  };
  const homeTodayLabel = (sport, daily) => {
    if (sport.type === "reps") {
      if (sport.weightExercise) {
        return `${formatWeightValue(getRollingWeightTotal(logs, sport.id))} ${t("label.weightUnit")}`;
      }
      return `${daily.reps || 0} ${repsShort}`;
    }
    return formatScreenTime(daily.seconds || 0);
  };

  return (
    <SafeAreaView style={styles.container}>
        <ScrollView
          ref={(node) => {
            scrollViewRef.current = node;
            homeScrollRef.current = node;
          }}
          contentContainerStyle={[
            styles.scrollContent,
            styles.homeScrollContent,
            { paddingTop: 12 + (safeAreaInsets.top || 0) },
          ]}
          onScroll={handleHomeScroll}
          scrollEventThrottle={16}
      >
        <View style={styles.homeHeaderRow}>
          <Text style={styles.homeTitle}>{appTitle}</Text>
          {streakDays > 0 ? (
            <View style={styles.streakChip}>
              <Text style={styles.streakChipText}>
                {t(streakDays === 1 ? "label.streakOneDay" : "label.streakDays", {
                  count: streakDays,
                })}
              </Text>
            </View>
          ) : null}
        </View>
        {iosScreenTimeEnabled && iosScreenTimeSetupNeeded ? (
          <View style={[styles.serviceIssueCard, styles.iosSetupCard]}>
            <Text style={styles.serviceIssueTitle}>
              {t("label.iosScreenTimeSetupTitle")}
            </Text>
            <Text style={styles.serviceIssueText}>
              {t("label.iosScreenTimeSetupBody")}
            </Text>
            <View style={styles.serviceIssueActions}>
              <Pressable
                style={styles.permissionActionButton}
                onPress={() => setIsAppsSettingsOpen(true)}
              >
                <Text style={styles.permissionActionButtonText}>
                  {t("label.iosScreenTimeSetupButton")}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {serviceIssue ? (
          <View style={styles.serviceIssueCard}>
            <Text style={styles.serviceIssueTitle}>
              {t("label.serviceIssueTitle")}
            </Text>
            <Text style={styles.serviceIssueText}>
              {t(SERVICE_ISSUE_TEXT_KEYS[serviceIssue])}
            </Text>
            <Text style={styles.serviceIssueSteps}>
              {t("label.serviceIssueSteps")}
            </Text>
            <View style={styles.serviceIssueActions}>
              <Pressable
                style={styles.permissionActionButton}
                onPress={openAccessibilitySettingsDirect}
              >
                <Text style={styles.permissionActionButtonText}>
                  {t("label.serviceIssueOpenAccessibility")}
                </Text>
              </Pressable>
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
              <Pressable
                style={styles.secondaryButton}
                onPress={refreshMainPermissions}
              >
                <Text style={styles.secondaryButtonText}>
                  {t("label.serviceIssueRecheck")}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {showGettingStartedBlock ? (
          <View style={styles.permissionCardLarge}>
            <Text style={styles.permissionTitle}>
              {t("label.gettingStarted")}
            </Text>
            <Text style={styles.permissionHint}>
              {t("label.permissionsHint")}
            </Text>
            <View style={styles.permissionList}>
              {accessibilityMissing ? (
                <View style={styles.permissionItem}>
                  <Text style={styles.permissionItemTitle}>
                    {t("label.accessibilityTitle")}
                  </Text>
                  <Text style={styles.permissionItemText}>
                    {t("label.accessibilityReason")}
                  </Text>
                  <View style={styles.permissionItemActions}>
                    <Pressable
                      style={styles.permissionActionButton}
                      onPress={requestAccessibilityAccess}
                    >
                      <Text style={styles.permissionActionButtonText}>
                        {t("label.accessibilityDisclosureConfirm")}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
              {usageAccessMissing ? (
                <View style={styles.permissionItem}>
                  <Text style={styles.permissionItemTitle}>
                    {t("label.usageAccessTitle")}
                  </Text>
                  <Text style={styles.permissionItemText}>
                    {t("label.usageAccessReason")}
                  </Text>
                  <View style={styles.permissionItemActions}>
                    <Pressable
                      style={styles.permissionActionButton}
                      onPress={openUsageAccessSettings}
                    >
                      <Text style={styles.permissionActionButtonText}>
                        {t("label.openUsageAccess")}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        ) : null}
        {renderAccessibilityDisclosureModal()}
        {screenTimeFeaturesEnabled ? (
          <Pressable
            style={styles.heroCard}
            ref={tutorialScreenTimeRef}
            onPress={openScreenTimeDetails}
          >
            <Text style={styles.heroEyebrow}>{t("label.heroFreeToday")}</Text>
            <Text style={styles.heroValue}>
              {formatScreenTime(totalRemainingSeconds)}
            </Text>
            <Text style={styles.heroMeta}>
              {t("label.heroEarnedMeta", {
                time: formatScreenTime(rollingEarnedSeconds),
              })}
              {(usageState.carryoverSeconds || 0) > 0
                ? `  ·  ${t("label.carryover")}: ${formatScreenTime(
                    usageState.carryoverSeconds
                  )}`
                : ""}
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          style={styles.lockedAppsRow}
          onPress={() => setIsAppsSettingsOpen(true)}
        >
          <Text style={styles.lockedAppsText}>
            {homeLockedAppsCount > 0
              ? t(
                  homeLockedAppsCount === 1
                    ? "label.lockedAppsOne"
                    : "label.lockedAppsCount",
                  { count: homeLockedAppsCount }
                )
              : t("label.lockedAppsNone")}
          </Text>
          <Text style={styles.lockedAppsLink}>{t("label.change")}</Text>
        </Pressable>
        <View style={styles.homeSectionRow}>
          <Text style={styles.homeSectionTitle}>{t("label.yourExercises")}</Text>
          <Pressable
            style={styles.homeEditToggle}
            onPress={() => setHomeEditMode((prev) => !prev)}
          >
            <Text style={styles.homeEditToggleText}>
              {homeEditMode ? t("label.done") : t("label.editShort")}
            </Text>
          </Pressable>
        </View>
        {homeSports.length === 0 ? (
          <Text style={styles.helperText}>{t("label.noSports")}</Text>
        ) : null}
        <View style={styles.exerciseGrid}>
          {homeSports.map((sport, index) => {
            const daily = getRollingStats(logs, sport.id, sport);
            const sportLabel = getSportLabel(sport);
            return (
              <View
                key={sport.id}
                style={styles.exerciseTileWrap}
                ref={sport.id === tutorialSportId ? tutorialFirstSportRef : undefined}
              >
                <Pressable
                  style={styles.exerciseTile}
                  onPress={() =>
                    homeEditMode ? openSportModal(sport) : handleSelectSport(sport.id)
                  }
                >
                  <Text style={styles.exerciseTileName} numberOfLines={2}>
                    {sport.icon ? `${sport.icon} ` : ""}
                    {sportLabel}
                  </Text>
                  <Text style={styles.exerciseTileReward} numberOfLines={1}>
                    {homeRewardLabel(sport)}
                  </Text>
                  <Text style={styles.exerciseTileToday} numberOfLines={1}>
                    {t("label.todayShort")} {homeTodayLabel(sport, daily)}
                  </Text>
                </Pressable>
                {homeEditMode ? (
                  <View style={styles.exerciseEditRow}>
                    <Pressable
                      style={styles.exerciseEditButton}
                      onPress={() => moveSport(sport.id, -1)}
                      disabled={index === 0}
                    >
                      <Text style={styles.exerciseEditText}>↑</Text>
                    </Pressable>
                    <Pressable
                      style={styles.exerciseEditButton}
                      onPress={() => moveSport(sport.id, 1)}
                      disabled={index === homeSports.length - 1}
                    >
                      <Text style={styles.exerciseEditText}>↓</Text>
                    </Pressable>
                    <Pressable
                      style={styles.exerciseEditButton}
                      onPress={() => setStatsSportId(sport.id)}
                    >
                      <ActionGlyph type="stats" color={COLORS.text} />
                    </Pressable>
                    {isAndroid ? (
                      <Pressable
                        style={styles.exerciseEditButton}
                        onPress={() => requestWidgetPin(sport.id, sportLabel)}
                      >
                        <WidgetGlyph color={COLORS.text} />
                      </Pressable>
                    ) : null}
                    <Pressable
                      style={styles.exerciseEditButton}
                      onPress={() =>
                        confirmAction(t("label.confirmHide"), () =>
                          handleHideSport(sport.id, true)
                        )
                      }
                    >
                      <ActionGlyph type="hide" color={COLORS.text} />
                    </Pressable>
                    {canDeleteSport(sport) ? (
                      <Pressable
                        style={styles.exerciseEditButton}
                        onPress={() =>
                          confirmAction(t("label.confirmDelete"), () =>
                            handleDeleteSport(sport.id)
                          )
                        }
                      >
                        <ActionGlyph type="delete" color={COLORS.text} />
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
          <View style={styles.exerciseTileWrap}>
            <Pressable
              style={[styles.exerciseTile, styles.exerciseTileAdd]}
              ref={tutorialAddSportRef}
              collapsable={false}
              onPress={() => openSportModal()}
              accessibilityRole="button"
            >
              <Text style={styles.exerciseTileAddPlus}>+</Text>
              <Text style={styles.exerciseTileAddText}>{t("label.addSportShort")}</Text>
            </Pressable>
          </View>
        </View>
        {homeLastSport ? (
          <Pressable
            style={styles.bigPrimaryButton}
            onPress={() => handleSelectSport(homeLastSport.id)}
          >
            <Text style={styles.bigPrimaryButtonText}>
              {t("label.startTrainingWith", { sport: getSportLabel(homeLastSport) })}
            </Text>
          </Pressable>
        ) : null}
        {weeklyReview ? (
          <View style={styles.weekCard}>
            <Text style={styles.weekCardTitle}>{t("label.weekReviewTitle")}</Text>
            <Text style={styles.weekCardText}>
              {t("label.weekReviewBody", {
                days: weeklyReview.activeDays,
                time: formatScreenTime(weeklyReview.earnedSeconds),
              })}
            </Text>
            {weeklyReview.prevEarnedSeconds > 0 ? (
              <Text style={styles.weekCardMeta}>
                {t("label.weekReviewPrev", {
                  time: formatScreenTime(weeklyReview.prevEarnedSeconds),
                })}
              </Text>
            ) : null}
            {weeklyReview.topSport ? (
              <Text style={styles.weekCardMeta}>
                {t("label.weekReviewTop", {
                  sport: getSportLabel(weeklyReview.topSport),
                })}
              </Text>
            ) : null}
          </View>
        ) : null}
        {homeEditMode ? (
          <View style={styles.hiddenSection}>
            <Pressable
              style={styles.secondaryButton}
              onPress={() => setCategoriesModalOpen(true)}
            >
              <Text style={styles.secondaryButtonText}>
                {t("label.manageCategories")}
              </Text>
            </Pressable>
            <Pressable
              style={styles.hiddenToggle}
              onPress={() => setShowHidden((s) => !s)}
            >
              <Text style={styles.hiddenToggleText}>
                {showHidden ? t("label.hiddenHide") : t("label.hiddenShow")} ({filteredHiddenSports.length})
              </Text>
              <Text style={styles.hiddenToggleIcon}>{showHidden ? "v" : ">"}</Text>
            </Pressable>
            {showHidden
              ? filteredHiddenSports.map((sport) => (
                  <View key={sport.id} style={styles.hiddenSportRow}>
                    <Text style={styles.hiddenSportName} numberOfLines={1}>
                      {getSportLabel(sport)}
                    </Text>
                    <Pressable
                      style={styles.secondaryButton}
                      onPress={() => handleHideSport(sport.id, false)}
                    >
                      <Text style={styles.secondaryButtonText}>
                        {t("label.show")}
                      </Text>
                    </Pressable>
                    {canDeleteSport(sport) ? (
                      <Pressable
                        style={styles.exerciseEditButton}
                        onPress={() =>
                          confirmAction(t("label.confirmDelete"), () =>
                            handleDeleteSport(sport.id)
                          )
                        }
                      >
                        <ActionGlyph type="delete" color={COLORS.text} />
                      </Pressable>
                    ) : null}
                  </View>
                ))
              : null}
          </View>
        ) : null}
    </ScrollView>
    </SafeAreaView>
  );
}
