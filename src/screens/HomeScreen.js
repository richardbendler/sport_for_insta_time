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
  TextInput,
  View,
} from "react-native";
import {
  styles,
} from "../styles";
import {
  SERVICE_ISSUE_TEXT_KEYS,
  iosScreenTimeEnabled,
  DEFAULT_ICON,
} from "../core/config";
import {
  COLORS,
} from "../theme";
import {
  isAndroid,
} from "../../platform";
import React from "react";

const SORT_MODES = [
  { id: "recent", labelKey: "label.sortRecent" },
  { id: "alpha", labelKey: "label.sortAlpha" },
  { id: "manual", labelKey: "label.sortManual" },
];

export default function renderHomeScreen(ctx) {
  const {
    ActionGlyph,
    WidgetGlyph,
    accessibilityMissing,
    activeAction,
    activeActionBody,
    activeActionLabel,
    activeActionTitle,
    activeFunFact,
    activeSports,
    appTitle,
    applySuggestedFactor,
    batteryOptimizationMissing,
    canDeleteSport,
    confirmAction,
    filteredActiveSports,
    filteredHiddenSports,
    getSportAccentColor,
    getSportLabel,
    handleDeleteSport,
    handleHideSport,
    handleHomeScroll,
    handleMotivationAction,
    handleMotivationDismiss,
    handleSelectSport,
    hasProgressInsights,
    homeCategoryFilterId,
    homeCategoryTiles,
    homeEditMode,
    homeScrollRef,
    iosScreenTimeSetupNeeded,
    logs,
    motivationOpen,
    moveSport,
    openAccessibilitySettingsDirect,
    openBatteryOptimizationSettings,
    openScreenTimeDetails,
    openSportModal,
    openUsageAccessSettings,
    progressInsights,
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
    setHomeCategoryFilterId,
    setHomeEditMode,
    setIsAppsSettingsOpen,
    setNewName,
    setShowHidden,
    setSportSearch,
    setStatsSportId,
    settings,
    showGettingStartedBlock,
    showHidden,
    showMotivationBlock,
    showTipsCard,
    sportSearch,
    sportSearchMatchLabels,
    sportSortMode,
    sortMenuOpen,
    setSortMenuOpen,
    streakDays,
    t,
    tipsHeaderTitle,
    toggleTipsCard,
    totalRemainingSeconds,
    tutorialAddSportRef,
    tutorialFirstSportRef,
    tutorialScreenTimeRef,
    tutorialSportId,
    updateSetFactorPrompt,
    updateSportSortMode,
    usageAccessMissing,
    usageState,
    weeklyReview,
  } = ctx;
  const homeLockedAppsCount = (settings.controlledApps || []).length;
  const homeSports = filteredActiveSports;
  const searchActive = sportSearch.trim().length > 0;
  const canMove = sportSortMode === "manual" && !searchActive && !homeCategoryFilterId;
  const currentSortLabel = t(
    (SORT_MODES.find((mode) => mode.id === sportSortMode) || SORT_MODES[0]).labelKey
  );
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
  const createFromSearch = () => {
    const name = sportSearch.trim();
    openSportModal();
    if (name) {
      setNewName(name);
    }
  };

  const renderTipsCard = () => {
    if (!showTipsCard) {
      return null;
    }
    return (
      <View style={styles.tipsCard}>
        <Pressable
          style={styles.tipsHeader}
          onPress={toggleTipsCard}
          accessibilityRole="button"
          accessibilityState={{ expanded: motivationOpen }}
        >
          <View style={styles.tipsIconBubble}>
            <Text style={styles.tipsIcon}>
              {hasProgressInsights ? "\u{1F4C8}" : "\u{1F4A1}"}
            </Text>
          </View>
          <View style={styles.tipsHeaderTextColumn}>
            <Text style={styles.tipsEyebrow}>{t("label.tipsAndProgress")}</Text>
            <Text
              style={styles.tipsHeaderTitle}
              numberOfLines={motivationOpen ? 3 : 1}
            >
              {tipsHeaderTitle}
            </Text>
          </View>
          <Text style={styles.tipsChevron}>{motivationOpen ? "\u2212" : "+"}</Text>
        </Pressable>
        {motivationOpen ? (
          <View style={styles.tipsBody}>
            {progressInsights.factorHints.map(({ sport, suggestion }) => (
              <View key={`factor-${sport.id}`} style={styles.tipsFact}>
                <Text style={styles.tipsFactTitle}>
                  {t("label.progressFactorHintTitle", {
                    sport: getSportLabel(sport),
                  })}
                </Text>
                <Text style={styles.tipsFactText}>
                  {t("label.progressFactorHintBody", {
                    earned: formatScreenTime(suggestion.averageSeconds),
                    target: formatScreenTime(suggestion.targetSeconds),
                    current: suggestion.currentFactor,
                    factor: suggestion.suggestedFactor,
                  })}
                </Text>
                <View style={styles.tipsActions}>
                  <Pressable
                    style={styles.tipsPrimaryButton}
                    onPress={async () => {
                      updateSetFactorPrompt(sport.id, { lastTs: suggestion.lastTs });
                      await applySuggestedFactor(sport.id, suggestion.suggestedFactor);
                    }}
                  >
                    <Text style={styles.tipsPrimaryButtonText}>
                      {t("label.setFactorSuggestApply")}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.tipsSecondaryButton}
                    onPress={() => updateSetFactorPrompt(sport.id, { never: true })}
                  >
                    <Text style={styles.tipsSecondaryButtonText}>
                      {t("label.setFactorSuggestNever")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
            {showMotivationBlock && activeAction ? (
              <View style={styles.tipsSection}>
                {hasProgressInsights ? (
                  <Text style={styles.tipsSectionTitle}>{activeActionTitle}</Text>
                ) : null}
                {activeActionBody ? (
                  <Text style={styles.tipsText}>{activeActionBody}</Text>
                ) : null}
                {activeFunFact?.text ? (
                  <View style={styles.tipsFact}>
                    <Text style={styles.tipsFactTitle}>
                      {t("label.motivationQuoteStartTitle")}
                    </Text>
                    <Text style={styles.tipsFactText}>{activeFunFact.text}</Text>
                  </View>
                ) : null}
                <View style={styles.tipsActions}>
                  <Pressable
                    style={[
                      styles.tipsPrimaryButton,
                      activeAction.disabled && styles.tipsButtonDisabled,
                    ]}
                    onPress={() => handleMotivationAction(activeAction)}
                    disabled={!!activeAction.disabled}
                  >
                    <Text style={styles.tipsPrimaryButtonText}>{activeActionLabel}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.tipsSecondaryButton}
                    onPress={() => handleMotivationDismiss(activeAction)}
                  >
                    <Text style={styles.tipsSecondaryButtonText}>
                      {t("label.motivationNotInterested")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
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
        keyboardShouldPersistTaps="handled"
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
            <Text style={styles.serviceIssueTitle}>{t("label.serviceIssueTitle")}</Text>
            <Text style={styles.serviceIssueText}>
              {t(SERVICE_ISSUE_TEXT_KEYS[serviceIssue])}
            </Text>
            <Text style={styles.serviceIssueSteps}>{t("label.serviceIssueSteps")}</Text>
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
              <Pressable style={styles.chipButton} onPress={refreshMainPermissions}>
                <Text style={styles.chipButtonText}>{t("label.serviceIssueRecheck")}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {showGettingStartedBlock ? (
          <View style={styles.permissionCardLarge}>
            <Text style={styles.permissionTitle}>{t("label.gettingStarted")}</Text>
            <Text style={styles.permissionHint}>{t("label.permissionsHint")}</Text>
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
            <Text style={styles.heroValue}>{formatScreenTime(totalRemainingSeconds)}</Text>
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
        <Pressable style={styles.lockedAppsRow} onPress={() => setIsAppsSettingsOpen(true)}>
          <Text style={styles.lockedAppsText}>
            {homeLockedAppsCount > 0
              ? t(
                  homeLockedAppsCount === 1 ? "label.lockedAppsOne" : "label.lockedAppsCount",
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

        <View style={styles.homeSearchWrap}>
          <Text style={styles.homeSearchIcon}>{"\u2315"}</Text>
          <TextInput
            style={styles.homeSearchInput}
            autoCorrect={false}
            autoCapitalize="none"
            placeholder={t("label.searchSports")}
            placeholderTextColor={COLORS.muted}
            value={sportSearch}
            onChangeText={setSportSearch}
            returnKeyType="search"
          />
          {searchActive ? (
            <Pressable
              style={styles.homeSearchClear}
              onPress={() => setSportSearch("")}
              accessibilityRole="button"
              accessibilityLabel={t("label.clearSearch")}
            >
              <ActionGlyph type="delete" color={COLORS.muted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.homeChipRow}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            style={[styles.filterChip, !homeCategoryFilterId && styles.filterChipActive]}
            onPress={() => setHomeCategoryFilterId(null)}
          >
            <Text
              style={[
                styles.filterChipText,
                !homeCategoryFilterId && styles.filterChipTextActive,
              ]}
            >
              {t("label.allCategories")} ({activeSports.length})
            </Text>
          </Pressable>
          {homeCategoryTiles.map((tile) => {
            const isActive = homeCategoryFilterId === tile.key;
            return (
              <Pressable
                key={tile.key}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => setHomeCategoryFilterId(isActive ? null : tile.key)}
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                  {tile.name} ({tile.count})
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            style={[styles.filterChip, styles.categoryFilterChipAdd]}
            onPress={() => setCategoriesModalOpen(true)}
          >
            <Text style={styles.categoryFilterChipAddText}>+ {t("label.categories")}</Text>
          </Pressable>
        </ScrollView>

        <View style={styles.homeSortRow}>
          <Pressable
            style={styles.homeSortButton}
            onPress={() => setSortMenuOpen((prev) => !prev)}
            accessibilityRole="button"
          >
            <Text style={styles.homeSortText}>
              {t("label.sortBy")}: <Text style={styles.homeSortValue}>{currentSortLabel}</Text>{" "}
              {sortMenuOpen ? "\u25B4" : "\u25BE"}
            </Text>
          </Pressable>
        </View>
        {sortMenuOpen ? (
          <View style={styles.homeSortMenu}>
            {SORT_MODES.map((mode) => {
              const isActive = sportSortMode === mode.id;
              return (
                <Pressable
                  key={mode.id}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => {
                    updateSportSortMode(mode.id);
                    setSortMenuOpen(false);
                  }}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {t(mode.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {homeEditMode && sportSortMode !== "manual" ? (
          <Text style={styles.homeHint}>{t("label.sortManualHint")}</Text>
        ) : null}

        {activeSports.length === 0 ? (
          <Text style={styles.helperText}>{t("label.noSports")}</Text>
        ) : null}
        {activeSports.length > 0 && homeSports.length === 0 ? (
          <View style={styles.homeEmptySearch}>
            <Text style={styles.helperText}>{t("label.noSportsMatch")}</Text>
            {searchActive ? (
              <Pressable style={styles.chipButton} onPress={createFromSearch}>
                <Text style={styles.chipButtonText}>
                  {t("label.createSportFromSearch", { name: sportSearch.trim() })}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={styles.exerciseGrid}>
          {homeSports.map((sport, index) => {
            const daily = getRollingStats(logs, sport.id, sport);
            const sportLabel = getSportLabel(sport);
            const accent = getSportAccentColor(sport.id);
            const matchedLabel = sportSearchMatchLabels.get(sport.id);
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
                  <View style={styles.exerciseTileTop}>
                    <View style={[styles.sportIconBadge, { backgroundColor: `${accent}2e` }]}>
                      <Text style={styles.sportIconBadgeText}>{sport.icon || DEFAULT_ICON}</Text>
                    </View>
                  </View>
                  <Text style={styles.exerciseTileName} numberOfLines={2}>
                    {sportLabel}
                  </Text>
                  {matchedLabel ? (
                    <Text style={styles.exerciseTileMatch} numberOfLines={1}>
                      {matchedLabel}
                    </Text>
                  ) : null}
                  <Text style={styles.exerciseTileReward} numberOfLines={1}>
                    {homeRewardLabel(sport)}
                  </Text>
                  <Text style={styles.exerciseTileToday} numberOfLines={1}>
                    {t("label.todayShort")} {homeTodayLabel(sport, daily)}
                  </Text>
                </Pressable>
                {homeEditMode ? (
                  <View style={styles.exerciseEditRow}>
                    {canMove ? (
                      <>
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
                      </>
                    ) : null}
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
          {!searchActive ? (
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
          ) : null}
        </View>

        {homeEditMode ? (
          <View style={styles.hiddenSection}>
            <Pressable
              style={styles.hiddenToggle}
              onPress={() => setShowHidden((s) => !s)}
            >
              <Text style={styles.hiddenToggleText}>
                {showHidden ? t("label.hiddenHide") : t("label.hiddenShow")} (
                {filteredHiddenSports.length})
              </Text>
              <Text style={styles.hiddenToggleIcon}>{showHidden ? "\u25B4" : "\u25BE"}</Text>
            </Pressable>
            {showHidden
              ? filteredHiddenSports.map((sport) => (
                  <View key={sport.id} style={styles.hiddenSportRow}>
                    <Text style={styles.hiddenSportName} numberOfLines={1}>
                      {sport.icon ? `${sport.icon} ` : ""}
                      {getSportLabel(sport)}
                    </Text>
                    <Pressable
                      style={styles.chipButton}
                      onPress={() => handleHideSport(sport.id, false)}
                    >
                      <Text style={styles.chipButtonText}>{t("label.show")}</Text>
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

        {renderTipsCard()}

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
      </ScrollView>
    </SafeAreaView>
  );
}
