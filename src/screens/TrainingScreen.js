import {
  difficultyLevelForSport,
  isIncrementalTimeSport,
  parsePositiveInteger,
  parsePositiveNumber,
  screenSecondsForEntry,
} from "../core/rewards";
import {
  RESUME_WINDOW_MS,
  getDayTotalChangeLabel,
  getDayTotalTrend,
} from "../core/charts";
import {
  ADMIN_FACTOR_REPS,
  ADMIN_FACTOR_TIME,
  ADMIN_FACTOR_WEIGHTED,
  DEFAULT_ICON,
} from "../core/config";
import {
  formatFactorValue,
} from "../core/sports";
import {
  formatDateLabel,
  formatDistanceValue,
  formatScreenTime,
  formatSeconds,
  formatTime,
  formatWeightValue,
} from "../core/format";
import {
  KeyboardAvoidingView,
  Modal,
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
  COLORS,
} from "../theme";
import {
  isIos,
} from "../../platform";
import CameraRepCounter from "../../CameraRepCounter";
import React from "react";

export default function renderTrainingScreen(ctx) {
  const {
    ActionGlyph,
    ScreenTimeBadge,
    addLogEntry,
    cameraCounterOpen,
    cameraCountingAvailable,
    commitPendingReps,
    confirmAction,
    decrementLogGroup,
    deleteLogGroup,
    discardPendingReps,
    getSportLabel,
    handleBackFromSport,
    handleManualRepsLog,
    handleResumeStart,
    handleStart,
    handleStop,
    height,
    incrementReps,
    isFormulaModalOpen,
    manualRepsInput,
    manualRepsInputRef,
    manualTimeHours,
    manualTimeKm,
    manualTimeMinutes,
    manualTimeSeconds,
    openSportModal,
    pendingReps,
    recentRepsEntries,
    recentRepsEntryGroups,
    recentTimeEntries,
    recentTimeEntryGroups,
    recentWeightEntries,
    recentWeightEntryGroups,
    renderManualTimeModal,
    repsInputMode,
    repsShort,
    resumeEntryRef,
    running,
    screenTimeFeaturesEnabled,
    scrollToInput,
    selectedSport,
    sessionSeconds,
    setCameraCounterOpen,
    setIsFormulaModalOpen,
    setIsManualTimeModalOpen,
    setManualRepsInput,
    setRepsInputMode,
    setSportDetailContentHeight,
    setSportDetailScrollHeight,
    setStatsSportId,
    setWeightEntryReps,
    setWeightEntryWeight,
    sportDetailScrollRef,
    t,
    todayStats,
    todayWeightTotal,
    toggleVoice,
    tutorialBackButtonRef,
    tutorialTrackingAreaRef,
    updateDayStat,
    voiceCountingAvailable,
    voiceEnabled,
    voiceStatusText,
    weightEntryReps,
    weightEntryRepsRef,
    weightEntryWeight,
    weightEntryWeightRef,
    workoutDisplayReps,
  } = ctx;
    const isReps = selectedSport.type === "reps";
    const isWeightMode = isReps && selectedSport.weightExercise;
    const isSimpleReps = isReps && !selectedSport.weightExercise;
    const isIncrementalTimeMode = isIncrementalTimeSport(selectedSport);
    const resumeLabelRaw = t("label.resume");
    const startNewLabelRaw = t("label.startNew");
    const resumeLabel =
      resumeLabelRaw && resumeLabelRaw.trim()
        ? resumeLabelRaw
        : t("label.start");
    const startNewLabel =
      startNewLabelRaw && startNewLabelRaw.trim()
        ? startNewLabelRaw
        : t("label.start");
    const latestTimeEntry = recentTimeEntries[0] || null;
    const hasLastTimeEntry = !!latestTimeEntry?.ts;
    const canResumeLatestTimeEntry =
      hasLastTimeEntry &&
      Date.now() - latestTimeEntry.ts <= RESUME_WINDOW_MS &&
      !isIncrementalTimeMode;
    const timePrimaryActionLabel = canResumeLatestTimeEntry
      ? startNewLabel
      : t("label.start");
    const userFactor = difficultyLevelForSport(selectedSport); // Screen Time Faktor (userFactor)
    // Admin factor is displayed as "Fix Factor" in the UI.
    const adminFactor = isWeightMode
      ? ADMIN_FACTOR_WEIGHTED
      : isReps
      ? ADMIN_FACTOR_REPS
      : ADMIN_FACTOR_TIME;
    const formulaBaseLabel = isWeightMode
      ? `${t("label.weightUnit")} × ${repsShort}`
      : isReps
      ? repsShort
      : t("label.formulaTimeUnit");
    const combinedFactor = adminFactor * userFactor;
    const formulaShort = `${formulaBaseLabel} × ${formatFactorValue(
      adminFactor
    )} × ${formatFactorValue(userFactor)}`;
    const screenTimePerRepSeconds = isSimpleReps
      ? screenSecondsForEntry(selectedSport, { reps: 1 })
      : null;
    const screenTimePerMinuteSeconds =
      selectedSport.type === "time"
        ? screenSecondsForEntry(selectedSport, { seconds: 60 })
        : null;
    const formulaBadgeValue =
      screenTimePerRepSeconds != null
        ? t("label.rewardPerRepShort", { time: formatScreenTime(screenTimePerRepSeconds) })
        : screenTimePerMinuteSeconds != null
        ? t("label.rewardPerMinuteShort", { time: formatScreenTime(screenTimePerMinuteSeconds) })
        : `${formulaBaseLabel} × ${formatFactorValue(combinedFactor)}`;
    const manualTimeHoursValue = Math.max(
      0,
      Number.parseInt(manualTimeHours, 10) || 0
    );
    const manualTimeMinutesValue = Math.max(
      0,
      Number.parseInt(manualTimeMinutes, 10) || 0
    );
    const manualTimeSecondsValue = Math.max(
      0,
      Number.parseInt(manualTimeSeconds, 10) || 0
    );
    const manualTimeInputSeconds =
      manualTimeHoursValue * 3600 +
      manualTimeMinutesValue * 60 +
      manualTimeSecondsValue;
    const manualTimeKmValue = parsePositiveNumber(manualTimeKm);
    const manualTimePreviewSeconds =
      selectedSport.type === "time" && manualTimeInputSeconds > 0
        ? screenSecondsForEntry(selectedSport, {
            seconds: manualTimeInputSeconds,
            km: manualTimeKmValue,
          })
        : 0;
    const userFactorDeltaPercent = Math.round((userFactor - 1) * 100);
    const userFactorPercentText = `${userFactorDeltaPercent > 0 ? "+" : ""}${userFactorDeltaPercent}%`;
    const previewWeight = parsePositiveNumber(weightEntryWeight);
    const previewReps = parsePositiveInteger(weightEntryReps);
    const weightPreviewSeconds =
      isWeightMode && previewWeight > 0 && previewReps > 0
        ? screenSecondsForEntry(selectedSport, {
            reps: previewReps,
            weight: previewWeight,
          })
        : 0;
    const logWeightSet = () => {
      if (!isWeightMode) {
        return;
      }
      const weight = parsePositiveNumber(weightEntryWeight);
      const reps = parsePositiveInteger(weightEntryReps);
      if (weight <= 0 || reps <= 0) {
        return;
      }
      const entry = {
        ts: Date.now(),
        reps,
        weight,
      };
      const loggedEntry = addLogEntry(selectedSport, entry);
      const addedSeconds =
        loggedEntry?.screenSeconds ??
        screenSecondsForEntry(selectedSport, entry);
      updateDayStat(selectedSport.id, (dayStats) => ({
        ...dayStats,
        reps: dayStats.reps + reps,
        screenSeconds: (dayStats.screenSeconds || 0) + addedSeconds,
      }));
      setWeightEntryReps("");
    };
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              style={styles.backButton}
              ref={tutorialBackButtonRef}
              onPress={handleBackFromSport}
            >
              <Text style={styles.backText}>‹ {t("label.back")}</Text>
            </Pressable>
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerIcon}>{selectedSport.icon || DEFAULT_ICON}</Text>
              <Text
                style={styles.headerTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {getSportLabel(selectedSport)}
              </Text>
            </View>
          </View>
          <Pressable
            style={styles.iconButton}
            onPress={() => openSportModal(selectedSport)}
            accessibilityRole="button"
            accessibilityLabel={t("label.editSport")}
          >
            <ActionGlyph type="edit" color={COLORS.text} />
          </Pressable>
        </View>
        <KeyboardAvoidingView
          style={styles.flexGrow}
          behavior={isIos ? "padding" : "height"}
          keyboardVerticalOffset={isIos ? 80 : 0}
        >
          <ScrollView
            ref={sportDetailScrollRef}
            contentContainerStyle={styles.sportDetailScrollContent}
            keyboardShouldPersistTaps="handled"
            onLayout={(event) =>
              setSportDetailScrollHeight(event.nativeEvent.layout.height)
            }
            onContentSizeChange={(_, height) =>
              setSportDetailContentHeight(height)
            }
          >
            <View style={styles.detailTopRow}>
              <Pressable
                style={styles.editSportButton}
                onPress={() => setStatsSportId(selectedSport.id)}
              >
                <View style={styles.editSportButtonContent}>
                  <ActionGlyph type="stats" color={COLORS.text} />
                  <Text style={styles.editSportButtonText}>
                    {t("menu.stats")}
                  </Text>
                </View>
              </Pressable>
              {screenTimeFeaturesEnabled ? (
                <Pressable
                  style={styles.formulaBadge}
                  onPress={() => setIsFormulaModalOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t("label.formulaTitle")}
                >
                  <Text style={styles.formulaBadgeTitle}>
                    {t("label.formulaBadge")} ›
                  </Text>
                  <Text
                    style={styles.formulaBadgeValue}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {formulaBadgeValue}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            {isSimpleReps ? (
              <View
                style={styles.trackingArea}
                ref={tutorialTrackingAreaRef}
              >
                <View style={styles.trackModeRow}>
                  {[
                    { id: "tap", label: t("label.inputModeTap") },
                    cameraCountingAvailable
                      ? { id: "camera", label: t("label.inputModeCamera") }
                      : null,
                    voiceCountingAvailable
                      ? { id: "voice", label: t("label.inputModeVoice") }
                      : null,
                    { id: "number", label: t("label.inputModeNumber") },
                  ]
                    .filter(Boolean)
                    .map((mode) => (
                      <Pressable
                        key={mode.id}
                        style={[
                          styles.trackModeChip,
                          repsInputMode === mode.id && styles.trackModeChipActive,
                        ]}
                        onPress={() => {
                          if (mode.id === "camera") {
                            setCameraCounterOpen(true);
                          }
                          if (mode.id === "voice" && !voiceEnabled) {
                            toggleVoice();
                          }
                          if (mode.id !== "voice" && voiceEnabled) {
                            toggleVoice();
                          }
                          setRepsInputMode(mode.id);
                        }}
                      >
                        <Text
                          style={[
                            styles.trackModeChipText,
                            repsInputMode === mode.id &&
                              styles.trackModeChipTextActive,
                          ]}
                        >
                          {mode.label}
                        </Text>
                      </Pressable>
                    ))}
                </View>
                {repsInputMode === "number" ? (
                  <View style={styles.manualEntryContainer}>
                    <TextInput
                      style={[styles.input, styles.manualRepsInput]}
                      ref={manualRepsInputRef}
                      value={manualRepsInput}
                      onChangeText={setManualRepsInput}
                      onFocus={() => scrollToInput(manualRepsInputRef)}
                      placeholder={t("label.manualRepsEntryPlaceholder")}
                      placeholderTextColor={COLORS.muted}
                      keyboardType="number-pad"
                    />
                    <Pressable
                      style={styles.bigPrimaryButton}
                      onPress={handleManualRepsLog}
                    >
                      <Text style={styles.bigPrimaryButtonText}>
                        {t("label.manualRepsEntryButton")}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    style={styles.tapCounterArea}
                    onPress={incrementReps}
                    accessibilityRole="button"
                    accessibilityLabel={t("label.tapHint")}
                  >
                    <Text style={styles.tapCounterValue}>{pendingReps}</Text>
                    <Text style={styles.tapCounterHint}>
                      {repsInputMode === "voice"
                        ? voiceStatusText || t("label.voiceCountInstruction")
                        : repsInputMode === "camera"
                        ? t("label.cameraCountHint")
                        : t("label.tapHint")}
                    </Text>
                  </Pressable>
                )}
                <View style={styles.setInfoCard}>
                  <View>
                    <Text style={styles.setInfoLabel}>
                      {pendingReps > 0
                        ? t("label.setEarns")
                        : t("label.perRepEarns")}
                    </Text>
                    <Text style={styles.setInfoValue}>
                      +{" "}
                      {formatScreenTime(
                        screenSecondsForEntry(selectedSport, {
                          reps: Math.max(1, pendingReps),
                        })
                      )}
                    </Text>
                  </View>
                  <Text style={styles.setInfoMeta}>
                    {t("label.todayAlready", { count: workoutDisplayReps })}
                  </Text>
                </View>
                {pendingReps > 0 && repsInputMode !== "number" ? (
                  <View style={styles.setActionsRow}>
                    <Pressable
                      style={styles.setDiscardButton}
                      onPress={() =>
                        confirmAction(t("label.discardSetConfirm"), discardPendingReps)
                      }
                    >
                      <Text style={styles.setDiscardText}>
                        {t("label.discardSet")}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.setSaveButton}
                      onPress={commitPendingReps}
                    >
                      <Text style={styles.bigPrimaryButtonText}>
                        {t("label.saveSet")}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
                {cameraCountingAvailable ? (
                  <CameraRepCounter
                    visible={cameraCounterOpen}
                    onClose={() => {
                      setCameraCounterOpen(false);
                      setRepsInputMode("tap");
                    }}
                    onRep={incrementReps}
                    colors={COLORS}
                    labels={{
                      reps: t("label.reps"),
                      hint: t("label.cameraCountHint"),
                      done: t("label.cameraCountDone"),
                      close: t("label.cancel"),
                      permissionHint: t("label.cameraPermissionHint"),
                      grantPermission: t("label.cameraGrantPermission"),
                      noDevice: t("label.cameraNoDevice"),
                      searchingDevice: t("label.cameraSearchingDevice"),
                    }}
                  />
                ) : null}
              </View>
            ) : isWeightMode ? (
              <View style={styles.weightEntryArea} ref={tutorialTrackingAreaRef}>
                <View style={styles.weightTopCounter}>
                  <Text style={styles.counterValue}>
                    {formatWeightValue(todayWeightTotal)}
                  </Text>
                  <Text
                    style={[
                      styles.helperText,
                      styles.trackingHelperText,
                      styles.weightTopHelper,
                    ]}
                  >
                    {t("label.today")} {t("label.weightUnit")}
                  </Text>
                </View>
            {/*
            <View style={styles.weightSummaryRow}>
              <View style={styles.weightSummaryColumn}>
                <Text style={styles.weightSummaryLabel}>{t("label.weightLastSet")}</Text>
                <Text style={styles.weightSummaryValue}>
                  {lastWorkoutWeightEntry
                    ? `${formatWeightValue(lastWorkoutWeightEntry.weight)} × ${lastWorkoutWeightEntry.reps}`
                    : t("label.weightEntryPreview")}
                </Text>
              </View>
              <View style={styles.weightSummaryColumn}>
                <Text style={styles.weightSummaryLabel}>{t("label.weightWorkoutTotal")}</Text>
                <Text style={styles.weightSummaryValue}>
                  {weightWorkoutTotal > 0
                    ? `${formatWeightValue(weightWorkoutTotal)} ${t("label.weightUnit")}`
                    : "-"}
                </Text>
              </View>
            </View>
            */}
            <View style={styles.weightFieldsRow}>
              <View style={styles.weightField}>
                <Text style={styles.weightFieldLabel}>
                  {t("label.weightEntryWeight")}
                </Text>
                <TextInput
                  style={[styles.input, styles.weightFieldInput]}
                  ref={weightEntryWeightRef}
                  value={weightEntryWeight}
                  onChangeText={setWeightEntryWeight}
                  onFocus={() => scrollToInput(weightEntryWeightRef)}
                  placeholder="60"
                  keyboardType="decimal-pad"
                  placeholderTextColor="#7a7a7a"
                />
              </View>
              <View style={styles.weightField}>
                <Text style={styles.weightFieldLabel}>
                  {t("label.weightEntryReps")}
                </Text>
                <TextInput
                  style={[styles.input, styles.weightFieldInput]}
                  ref={weightEntryRepsRef}
                  value={weightEntryReps}
                  onChangeText={setWeightEntryReps}
                  onFocus={() => scrollToInput(weightEntryRepsRef)}
                  placeholder="10"
                  keyboardType="number-pad"
                  placeholderTextColor="#7a7a7a"
                />
              </View>
            </View>
            {screenTimeFeaturesEnabled ? (
              <View style={styles.weightPreviewRow}>
                <Text style={styles.weightPreviewText}>
                  {t("label.weightEntryPreview")}:
                </Text>
                <ScreenTimeBadge seconds={weightPreviewSeconds} />
              </View>
            ) : null}
            <Pressable
              style={[
                styles.detailAccentButton,
                styles.detailPrimaryButton,
                styles.fullWidthButton,
              ]}
              onPress={logWeightSet}
            >
              <Text
                style={[
                  styles.detailAccentButtonText,
                  styles.detailPrimaryButtonText,
                ]}
              >
                {t("label.weightEntryButton")}
              </Text>
            </Pressable>
              </View>
            ) : (
              <View style={styles.trackingArea} ref={tutorialTrackingAreaRef}>
                {running || hasLastTimeEntry ? (
                  <View
                    style={[
                      styles.timeSessionHighlight,
                      running
                        ? styles.timeSessionHighlightActive
                        : styles.timeSessionHighlightRecent,
                    ]}
                  >
                    <Text style={styles.timeSessionHighlightLabel}>
                      {running
                        ? t("label.runningSession")
                        : t("label.lastRunningSession")}
                    </Text>
                    <Text style={styles.timeSessionHighlightValue}>
                      {formatSeconds(
                        running
                          ? sessionSeconds
                          : Number(latestTimeEntry?.seconds || 0)
                      )}
                    </Text>
                    {!running && latestTimeEntry?.ts ? (
                      <Text style={styles.timeSessionHighlightMeta}>
                        {formatTime(latestTimeEntry.ts)}
                      </Text>
                    ) : null}
                    {canResumeLatestTimeEntry ? (
                      <Pressable
                        style={[
                          styles.secondaryButton,
                          styles.detailSecondaryButton,
                          styles.timeSessionResumeButton,
                        ]}
                        onPress={() => handleResumeStart(latestTimeEntry)}
                      >
                        <Text
                          style={[
                            styles.secondaryButtonText,
                            styles.detailSecondaryButtonText,
                          ]}
                        >
                          {resumeLabel}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
                <Text style={styles.counterValue}>
                  {formatSeconds(
                    todayStats.seconds +
                      sessionSeconds -
                      (resumeEntryRef.current?.seconds || 0)
                  )}
                </Text>
                <Text style={[styles.helperText, styles.trackingHelperText]}>
                  {t("label.today")}
                </Text>
                <View style={styles.timerRow}>
                  {!running ? (
                    <Pressable
                      style={[
                        styles.detailAccentButton,
                        styles.detailPrimaryButton,
                        styles.timePrimaryActionButton,
                      ]}
                      onPress={handleStart}
                    >
                      <Text
                        style={[
                          styles.detailAccentButtonText,
                          styles.detailPrimaryButtonText,
                        ]}
                      >
                        {timePrimaryActionLabel}
                      </Text>
                    </Pressable>
                  ) : (
                <Pressable
                  style={[
                    styles.detailDangerAccentButton,
                    styles.detailDangerButton,
                    styles.timePrimaryActionButton,
                  ]}
                  onPress={handleStop}
                >
                  <Text
                    style={[
                      styles.primaryButtonText,
                      styles.detailPrimaryButtonText,
                    ]}
                  >
                    {t("label.stop")}
                  </Text>
                    </Pressable>
                  )}
                </View>
                <Pressable
                  style={[
                    styles.secondaryButton,
                    styles.detailSecondaryButton,
                    styles.manualTimeOpenButton,
                  ]}
                  onPress={() => setIsManualTimeModalOpen(true)}
                >
                  <Text
                    style={[
                      styles.secondaryButtonText,
                      styles.detailSecondaryButtonText,
                    ]}
                  >
                    {t("label.manualTimeEntryTitle")}
                  </Text>
                </Pressable>
              </View>
            )}
            {renderManualTimeModal()}
            {screenTimeFeaturesEnabled &&
            !isSimpleReps &&
            (screenTimePerRepSeconds != null || screenTimePerMinuteSeconds != null) ? (
              <View style={styles.formulaRateRow}>
                {screenTimePerRepSeconds != null ? (
                  <View style={styles.formulaRateItem}>
                    <Text style={styles.formulaRateText}>
                      {t("label.screenRateReps")}:
                    </Text>
                    <ScreenTimeBadge seconds={screenTimePerRepSeconds} />
                  </View>
                ) : null}
                {screenTimePerMinuteSeconds != null ? (
                  <View style={styles.formulaRateItem}>
                    <Text style={styles.formulaRateText}>
                      {t("label.screenRateTime")}:
                    </Text>
                    <ScreenTimeBadge seconds={screenTimePerMinuteSeconds} />
                  </View>
                ) : null}
              </View>
            ) : null}
            {isWeightMode && recentWeightEntries.length > 0 ? (
              <View style={styles.weightHistoryCard}>
                <Text style={styles.sectionTitle}>{t("label.weightHistory")}</Text>
                <ScrollView
                  style={[
                    styles.weightHistoryScroll,
                    { maxHeight: Math.max(260, height * 0.45) },
                  ]}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                >
                  {recentWeightEntryGroups.map((group, groupIndex) => {
                    const dayTrend = getDayTotalTrend(
                      recentWeightEntryGroups,
                      groupIndex,
                      "totalWeight"
                    );
                    const dayChange = getDayTotalChangeLabel(
                      recentWeightEntryGroups,
                      groupIndex,
                      "totalWeight"
                    );
                    return (
                    <View key={group.dayKey} style={styles.weightHistoryDayGroup}>
                      <View style={styles.weightHistoryDayHeader}>
                        <Text style={styles.weightHistoryDateLabel}>
                          {formatDateLabel(group.dayKey)}
                        </Text>
                        <Text
                          style={[
                            styles.weightHistoryDayTotal,
                            dayTrend === "up" && styles.weightHistoryDayTotalUp,
                            dayTrend === "down" && styles.weightHistoryDayTotalDown,
                          ]}
                        >
                          {t("label.dayTotal")}: {formatWeightValue(Math.round(group.totalWeight))}{" "}
                          {t("label.weightUnit")}
                          {dayChange}
                        </Text>
                      </View>
                      {group.entries.map((entry, index) => (
                        <View
                          key={entry.id || entry.ts}
                          style={[
                            styles.weightHistoryRow,
                            index === group.entries.length - 1 &&
                              styles.weightHistoryRowLast,
                          ]}
                        >
                          <Text style={styles.weightHistoryTime}>
                            {formatTime(entry.ts || Date.now())}
                          </Text>
                          <View style={styles.statRowActions}>
                            <View style={styles.weightHistorySetColumn}>
                              <Text style={styles.weightHistorySet}>
                                {formatWeightValue(entry.weight)}{" "}
                                {t("label.weightUnit")} × {entry.reps}{" "}
                                {repsShort}{" "}
                              <Text style={styles.weightHistorySetTotal}>
                                = {formatWeightValue(
                                  Math.round(
                                    (Number(entry.weight) || 0) *
                                      (Number(entry.reps) || 0)
                                  )
                                )}{" "}
                                {t("label.weightUnit")}
                              </Text>
                              </Text>
                              <ScreenTimeBadge seconds={entry.screenSeconds} />
                            </View>
                            <Pressable
                              style={styles.statMinusButton}
                              onPress={() =>
                                decrementLogGroup(selectedSport, entry.logDayKey, {
                                  startTs: entry.ts,
                                  endTs: entry.ts,
                                })
                              }
                            >
                              <Text style={styles.statMinusText}>-</Text>
                            </Pressable>
                            <Pressable
                              style={styles.statDeleteButton}
                              onPress={() =>
                                confirmAction(t("label.confirmDelete"), () =>
                                  deleteLogGroup(
                                    selectedSport.id,
                                    entry.logDayKey,
                                    { startTs: entry.ts, endTs: entry.ts },
                                    selectedSport.type
                                  )
                                )
                              }
                            >
                              <Text style={styles.statDeleteText}>
                                {t("label.delete")}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
            {isSimpleReps && recentRepsEntries.length > 0 ? (
              <View style={styles.weightHistoryCard}>
                <Text style={styles.sectionTitle}>{t("label.repsHistory")}</Text>
                <ScrollView
                  style={[
                    styles.weightHistoryScroll,
                    { maxHeight: Math.max(260, height * 0.45) },
                  ]}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                >
                  {recentRepsEntryGroups.map((group, groupIndex) => {
                    const dayTrend = getDayTotalTrend(
                      recentRepsEntryGroups,
                      groupIndex,
                      "totalReps"
                    );
                    const dayChange = getDayTotalChangeLabel(
                      recentRepsEntryGroups,
                      groupIndex,
                      "totalReps"
                    );
                    return (
                    <View key={group.dayKey} style={styles.weightHistoryDayGroup}>
                      <View style={styles.weightHistoryDayHeader}>
                        <Text style={styles.weightHistoryDateLabel}>
                          {formatDateLabel(group.dayKey)}
                        </Text>
                        <Text
                          style={[
                            styles.weightHistoryDayTotal,
                            dayTrend === "up" && styles.weightHistoryDayTotalUp,
                            dayTrend === "down" && styles.weightHistoryDayTotalDown,
                          ]}
                        >
                          {t("label.dayTotal")}: {group.totalReps} {repsShort}
                          {dayChange}
                        </Text>
                      </View>
                      {group.entries.map((entry, index) => (
                        <View
                          key={entry.id || entry.ts}
                          style={[
                            styles.weightHistoryRow,
                            index === group.entries.length - 1 &&
                              styles.weightHistoryRowLast,
                          ]}
                        >
                          <Text style={styles.weightHistoryTime}>
                            {formatTime(entry.ts || Date.now())}
                          </Text>
                          <View style={styles.statRowActions}>
                            <View style={styles.weightHistorySetColumn}>
                              <Text style={styles.weightHistorySet}>
                                {entry.reps} {repsShort}
                              </Text>
                              <ScreenTimeBadge seconds={entry.screenSeconds} />
                            </View>
                            <Pressable
                              style={styles.statMinusButton}
                              onPress={() =>
                                decrementLogGroup(selectedSport, entry.logDayKey, {
                                  startTs: entry.ts,
                                  endTs: entry.ts,
                                })
                              }
                            >
                              <Text style={styles.statMinusText}>-</Text>
                            </Pressable>
                            <Pressable
                              style={styles.statDeleteButton}
                              onPress={() =>
                                confirmAction(t("label.confirmDelete"), () =>
                                  deleteLogGroup(
                                    selectedSport.id,
                                    entry.logDayKey,
                                    { startTs: entry.ts, endTs: entry.ts },
                                    selectedSport.type
                                  )
                                )
                              }
                            >
                              <Text style={styles.statDeleteText}>
                                {t("label.delete")}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
            {selectedSport.type === "time" && recentTimeEntries.length > 0 ? (
              <View style={styles.weightHistoryCard}>
                <Text style={styles.sectionTitle}>{t("label.timeHistory")}</Text>
                <ScrollView
                  style={[
                    styles.weightHistoryScroll,
                    { maxHeight: Math.max(260, height * 0.45) },
                  ]}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                >
                  {recentTimeEntryGroups.map((group, groupIndex) => {
                    const dayTrend = getDayTotalTrend(
                      recentTimeEntryGroups,
                      groupIndex,
                      "totalSeconds"
                    );
                    const dayChange = getDayTotalChangeLabel(
                      recentTimeEntryGroups,
                      groupIndex,
                      "totalSeconds"
                    );
                    return (
                    <View key={group.dayKey} style={styles.weightHistoryDayGroup}>
                      <View style={styles.weightHistoryDayHeader}>
                        <Text style={styles.weightHistoryDateLabel}>
                          {formatDateLabel(group.dayKey)}
                        </Text>
                        <Text
                          style={[
                            styles.weightHistoryDayTotal,
                            dayTrend === "up" && styles.weightHistoryDayTotalUp,
                            dayTrend === "down" && styles.weightHistoryDayTotalDown,
                          ]}
                        >
                          {t("label.dayTotal")}: {formatSeconds(group.totalSeconds)}
                          {group.totalKm > 0
                            ? ` · ${formatDistanceValue(group.totalKm)} ${t("label.distanceKm")}`
                            : ""}
                          {dayChange}
                        </Text>
                      </View>
                      {group.entries.map((entry, index) => (
                        <View
                          key={entry.id || entry.ts}
                          style={[
                            styles.weightHistoryRow,
                            index === group.entries.length - 1 &&
                              styles.weightHistoryRowLast,
                          ]}
                        >
                          <Text style={styles.weightHistoryTime}>
                            {formatTime(entry.ts || Date.now())}
                          </Text>
                          <View style={styles.statRowActions}>
                            <View style={styles.weightHistorySetColumn}>
                              <Text style={styles.weightHistorySet}>
                                {formatSeconds(entry.seconds)}
                                {entry.km > 0
                                  ? ` · ${formatDistanceValue(entry.km)} ${t("label.distanceKm")}`
                                  : ""}
                              </Text>
                              <ScreenTimeBadge seconds={entry.screenSeconds} />
                            </View>
                            <Pressable
                              style={styles.statMinusButton}
                              onPress={() =>
                                decrementLogGroup(selectedSport, entry.logDayKey, {
                                  startTs: entry.ts,
                                  endTs: entry.ts,
                                })
                              }
                            >
                              <Text style={styles.statMinusText}>-</Text>
                            </Pressable>
                            <Pressable
                              style={styles.statDeleteButton}
                              onPress={() =>
                                confirmAction(t("label.confirmDelete"), () =>
                                  deleteLogGroup(
                                    selectedSport.id,
                                    entry.logDayKey,
                                    { startTs: entry.ts, endTs: entry.ts },
                                    selectedSport.type
                                  )
                                )
                              }
                            >
                              <Text style={styles.statDeleteText}>
                                {t("label.delete")}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
            <View style={styles.sportDetailBottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
        {screenTimeFeaturesEnabled ? (
          <Modal
            visible={isFormulaModalOpen}
            animationType="slide"
            transparent
            onRequestClose={() => setIsFormulaModalOpen(false)}
          >
            <View style={styles.formulaModalOverlay}>
              <View style={styles.formulaModalCard}>
                <View style={styles.formulaModalHeader}>
                  <Text style={styles.sectionTitle}>
                    {t("label.formulaTitle")}
                  </Text>
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => setIsFormulaModalOpen(false)}
                  >
                    <Text style={styles.secondaryButtonText}>
                      {t("label.close")}
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.formulaDetailText}>
                  {t("label.formulaIntro")}
                </Text>
                <Text style={styles.formulaEquation}>
                  {t("label.screenTime")}: {formulaShort}
                </Text>
                {screenTimePerRepSeconds != null ? (
                  <Text style={styles.formulaDetailText}>
                    {t("label.screenRateReps")}:{" "}
                    {formatScreenTime(screenTimePerRepSeconds)}
                  </Text>
                ) : null}
                {screenTimePerMinuteSeconds != null ? (
                  <Text style={styles.formulaDetailText}>
                    {t("label.screenRateTime")}:{" "}
                    {formatScreenTime(screenTimePerMinuteSeconds)}
                  </Text>
                ) : null}
                <View style={styles.formulaFactorsRow}>
                  <View style={styles.formulaFactorCard}>
                    <Text style={styles.formulaFactorLabel}>
                      {t("label.formulaAdminFactor")}
                    </Text>
                    <Text style={styles.formulaFactorValue}>
                      {formatFactorValue(adminFactor)}
                    </Text>
                  </View>
                  <View style={styles.formulaFactorCard}>
                    <Text style={styles.formulaFactorLabel}>
                      {t("label.formulaUserFactor")}
                    </Text>
                    <Text style={styles.formulaFactorValue}>
                      {formatFactorValue(userFactor)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.formulaDetailText}>
                  {t("label.formulaAdminInfo")}
                </Text>
                <Text style={styles.formulaDetailText}>
                  {t("label.formulaUserEffect", {
                    percent: userFactorPercentText,
                  })}
                </Text>
                <Pressable
                  style={[styles.primaryButton, styles.fullWidthButton]}
                  onPress={() => {
                    setIsFormulaModalOpen(false);
                    openSportModal(selectedSport);
                  }}
                >
                  <Text style={styles.primaryButtonText}>
                    {t("label.formulaEditButton")}
                  </Text>
                </Pressable>
              </View>
            </View>
          </Modal>
        ) : null}
      </SafeAreaView>
    );
}
