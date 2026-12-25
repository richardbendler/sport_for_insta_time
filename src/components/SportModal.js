import React from "react";
import {
  SPORT_COLOR_POOL,
  formatFactorValue,
  getStandardSportLabel,
} from "../core/sports";
import {
  COLORS,
} from "../theme";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  styles,
} from "../styles";
import {
  ADMIN_FACTOR_REPS,
  ADMIN_FACTOR_TIME,
  ADMIN_FACTOR_WEIGHTED,
  DEFAULT_ICON,
  DEFAULT_INCREMENTAL_TIME_FACTOR,
  USER_FACTOR_OPTIONS,
} from "../core/config";
import {
  getDefaultRateMinutes,
  getDifficultyOptionIndex,
  normalizeIcon,
} from "../core/rewards";
import {
  displayCategoryName,
  formatLockExpiryLabel,
  formatScreenTime,
} from "../core/format";

export default function renderSportModalView(ctx) {
  const {
    ActionGlyph,
    adjustIncrementalTimeFactor,
    applyStandardSport,
    canDecreaseDifficulty,
    canDecreaseIncrementalTimeFactor,
    canIncreaseDifficulty,
    canIncreaseIncrementalTimeFactor,
    categories,
    closeSportModal,
    creditLockExpiresAtValue,
    customSuggestionLabel,
    customSuggestionUsed,
    difficultyLockActive,
    editingDifficultyMinimum,
    editingSportId,
    handleDifficultyButtonPress,
    handleSportNameChange,
    handleUseSearchAsCustom,
    isCustomSportMode,
    isSportModalOpen,
    language,
    newCategoryId,
    newDifficultyLevel,
    newIcon,
    newIncrementalTimeEnabled,
    newIncrementalTimeFactor,
    newName,
    newType,
    newWeightExercise,
    openColorPicker,
    renderTutorialOverlay,
    requestSaveSportModal,
    screenTimeFeaturesEnabled,
    selectedStandardSportId,
    setCategoriesModalOpen,
    setInfoModalKey,
    setNewCategoryId,
    setNewDifficultyLevel,
    setNewIcon,
    setNewIncrementalTimeEnabled,
    setNewIncrementalTimeFactor,
    setNewRateMinutes,
    setNewType,
    setNewWeightExercise,
    setShowIconInput,
    showCreditLockAlert,
    showCustomSuggestionButton,
    showIconInput,
    sportModalColorId,
    standardSportSuggestions,
    startHoldRepeat,
    stopHoldRepeat,
    t,
    tutorialOverlayInModal,
    tutorialSportDifficultyRef,
    tutorialSportIconRef,
    tutorialSportNameRef,
    tutorialSportSaveRef,
    tutorialSportTypeRef,
    tutorialSportWeightRef,
  } = ctx;

    if (!isSportModalOpen) {
      return null;
    }
    const normalizedColorId =
      Number.isInteger(sportModalColorId) && sportModalColorId >= 0
        ? sportModalColorId % SPORT_COLOR_POOL.length
        : 0;
    const indicatorColor =
      SPORT_COLOR_POOL[normalizedColorId] || COLORS.accent;
    return (
      <Modal
        visible={isSportModalOpen}
        animationType="fade"
        transparent
        onRequestClose={closeSportModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, styles.modalCardTall]}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>
                {editingSportId ? t("label.editSport") : t("label.addSport")}
              </Text>
              <Pressable
                style={styles.colorBadgeButton}
                onPress={openColorPicker}
                accessibilityRole="button"
                accessibilityLabel={t("label.chooseSportColor")}
              >
                <View
                  style={[
                    styles.colorBadge,
                    { backgroundColor: indicatorColor },
                  ]}
                />
              </Pressable>
            </View>
            <ScrollView
              style={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
            <View
              style={styles.createSportField}
              ref={tutorialSportNameRef}
              collapsable={false}
            >
              <Text style={styles.fieldLabel}>{t("label.sportNameLabel")}</Text>
              <View style={styles.searchInputWrapper}>
                <TextInput
                  style={[styles.searchInput, styles.searchInputWithClear]}
                  value={newName}
                  onChangeText={handleSportNameChange}
                  placeholder={t("label.sportNamePlaceholder")}
                  placeholderTextColor="#7a7a7a"
                />
                {newName.length > 0 ? (
                  <Pressable
                    style={styles.searchInputClearButton}
                    onPress={() => handleSportNameChange("")}
                    accessibilityRole="button"
                    accessibilityLabel={t("label.clearSearch")}
                  >
                    <ActionGlyph type="delete" color={COLORS.muted} />
                  </Pressable>
                ) : null}
              </View>
              {!editingSportId ? (
                <View style={styles.standardSuggestionWindow}>
                  <Text style={styles.suggestionsHeader}>
                    {t("label.sportSuggestions")}
                  </Text>
                  <View style={styles.suggestionListContainer}>
                    <ScrollView
                      contentContainerStyle={styles.suggestionList}
                      showsVerticalScrollIndicator={false}
                    >
                      {standardSportSuggestions.length > 0 ? (
                        standardSportSuggestions.map(({ entry, matchedLabel }) => {
                          const defaultLabel = getStandardSportLabel(entry, language);
                          const label = matchedLabel || defaultLabel;
                          const isActive = entry.id === selectedStandardSportId;
                          return (
                            <Pressable
                              key={entry.id}
                              style={[
                                styles.suggestionItem,
                                isActive && styles.suggestionItemActive,
                              ]}
                              onPress={() => applyStandardSport(entry)}
                            >
                              <View style={styles.suggestionMain}>
                                <Text style={styles.suggestionIcon}>
                                  {entry.icon || DEFAULT_ICON}
                                </Text>
                                <View>
                                  <Text style={styles.suggestionLabel}>{label}</Text>
                                  <Text style={styles.suggestionMeta}>
                                    {entry.type === "reps"
                                      ? t("label.reps")
                                      : t("label.timeBased")}
                                    {matchedLabel ? ` · ${defaultLabel}` : ""}
                                  </Text>
                                </View>
                              </View>
                            </Pressable>
                          );
                        })
                      ) : (
                        <Text style={styles.helperText}>
                          {t("label.noSportSuggestions")}
                        </Text>
                      )}
                    </ScrollView>
                  </View>
                  {showCustomSuggestionButton ? (
                    <Pressable
                      style={({ pressed }) => [
                        styles.customSuggestionButton,
                        (pressed || customSuggestionUsed) &&
                          styles.customSuggestionButtonActive,
                      ]}
                      onPress={handleUseSearchAsCustom}
                    >
                      {({ pressed }) => (
                        <Text
                          style={[
                            styles.customSuggestionButtonText,
                            (pressed || customSuggestionUsed) &&
                              styles.customSuggestionButtonTextActive,
                          ]}
                        >
                          {customSuggestionLabel}
                        </Text>
                      )}
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
            <View
              style={styles.createSportField}
              ref={tutorialSportIconRef}
              collapsable={false}
            >
              {isCustomSportMode ? (
                <>
                  <View style={styles.iconRow}>
                    <Pressable
                      style={styles.secondaryButton}
                      onPress={() => setShowIconInput((prev) => !prev)}
                    >
                      <Text style={styles.secondaryButtonText}>
                        {t("label.iconChoose")}
                      </Text>
                    </Pressable>
                    <Text style={styles.iconPreview}>{newIcon || DEFAULT_ICON}</Text>
                  </View>
                  {showIconInput ? (
                    <TextInput
                      style={styles.input}
                      value={newIcon}
                      onChangeText={(text) => setNewIcon(normalizeIcon(text))}
                      placeholder={t("label.iconPlaceholder")}
                      placeholderTextColor="#7a7a7a"
                      maxLength={2}
                    />
                  ) : null}
                </>
              ) : (
                <View style={styles.iconRow}>
                  <Text style={styles.helperText}>
                    {t("label.iconPlaceholder")}: {newIcon || DEFAULT_ICON}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.typeHeaderRow}>
              <Text style={styles.typeHeaderTitle}>
                {t("label.typePickerTitle")}
              </Text>
              <Pressable
                style={styles.infoButton}
                onPress={() =>
                  setInfoModalKey((prev) => (prev === "type" ? null : "type"))
                }
              >
                <Text style={styles.infoButtonText}>?</Text>
              </Pressable>
            </View>
            <View
              style={styles.createSportField}
              ref={tutorialSportTypeRef}
              collapsable={false}
            >
              <View style={styles.typeRow}>
                <Pressable
                  style={[
                    styles.typeButton,
                    newType === "reps" && styles.typeButtonActive,
                  ]}
                  onPress={() => {
                    setNewType("reps");
                    setNewRateMinutes(String(getDefaultRateMinutes("reps")));
                    setNewIncrementalTimeEnabled(false);
                  }}
                >
                  <Text
                    style={[
                      styles.typeButtonText,
                      newType === "reps" && styles.typeButtonTextActive,
                    ]}
                  >
                    {t("label.reps")}
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.typeButton,
                    newType === "time" && styles.typeButtonActive,
                  ]}
                  onPress={() => {
                    setNewType("time");
                    setNewRateMinutes(String(getDefaultRateMinutes("time")));
                    setNewWeightExercise(false);
                    setNewIncrementalTimeFactor(DEFAULT_INCREMENTAL_TIME_FACTOR);
                  }}
                >
                  <Text
                    style={[
                      styles.typeButtonText,
                      newType === "time" && styles.typeButtonTextActive,
                    ]}
                  >
                    {t("label.timeBased")}
                  </Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.createSportField}>
              <Text style={styles.rateLabel}>{t("label.categoryLabel")}</Text>
              <View style={styles.quickActionsRow}>
                <Pressable
                  style={[
                    styles.quickActionButton,
                    !newCategoryId && styles.quickActionButtonActive,
                  ]}
                  onPress={() => setNewCategoryId(null)}
                >
                  <Text
                    style={[
                      styles.quickActionText,
                      !newCategoryId && styles.quickActionTextActive,
                    ]}
                  >
                    {t("label.noCategory")}
                  </Text>
                </Pressable>
                {categories.map((category) => (
                  <Pressable
                    key={category.id}
                    style={[
                      styles.quickActionButton,
                      newCategoryId === category.id &&
                        styles.quickActionButtonActive,
                    ]}
                    onPress={() => setNewCategoryId(category.id)}
                  >
                    <Text
                      style={[
                        styles.quickActionText,
                        newCategoryId === category.id &&
                          styles.quickActionTextActive,
                      ]}
                    >
                      {displayCategoryName(category)}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  style={styles.quickActionButton}
                  onPress={() => setCategoriesModalOpen(true)}
                >
                  <Text style={styles.quickActionText}>
                    {t("label.manageCategories")}
                  </Text>
                </Pressable>
              </View>
            </View>
            {screenTimeFeaturesEnabled ? (
              <View
                style={[styles.sliderSection, styles.createSportField]}
                ref={tutorialSportDifficultyRef}
                collapsable={false}
              >
              <View style={styles.difficultyHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rateLabel}>{t("label.rewardLabel")}</Text>
                  <Text style={styles.rewardPreview}>
                    {newType === "reps" && !newWeightExercise
                      ? t("label.rewardPerRep", {
                          time: formatScreenTime(
                            ADMIN_FACTOR_REPS * newDifficultyLevel
                          ),
                        })
                      : newType === "reps"
                      ? t("label.rewardPerKgRep", {
                          time: formatScreenTime(
                            ADMIN_FACTOR_WEIGHTED * newDifficultyLevel * 10
                          ),
                        })
                      : t("label.rewardPerMinute", {
                          time: formatScreenTime(
                            ADMIN_FACTOR_TIME * 60 * newDifficultyLevel
                          ),
                        })}
                  </Text>
                </View>
                <View style={styles.difficultyHeaderActions}>
                  <Pressable
                    style={styles.infoButton}
                    onPress={() =>
                      setInfoModalKey((prev) =>
                        prev === "difficulty" ? null : "difficulty"
                      )
                    }
                  >
                    <Text style={styles.infoButtonText}>?</Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.trackModeRow}>
                {(newType === "reps" && !newWeightExercise
                  ? [
                      { id: "low", label: t("label.rewardLow"), value: 182 },
                      { id: "mid", label: t("label.rewardMid"), value: 364 },
                      { id: "high", label: t("label.rewardHigh"), value: 727 },
                    ]
                  : newType === "reps"
                  ? []
                  : [
                      { id: "low", label: t("label.rewardLow"), value: 200 },
                      { id: "mid", label: t("label.rewardMid"), value: 400 },
                      { id: "high", label: t("label.rewardHigh"), value: 800 },
                    ]
                ).map((preset) => {
                  const snapped =
                    USER_FACTOR_OPTIONS[getDifficultyOptionIndex(preset.value)];
                  const active = newDifficultyLevel === snapped;
                  return (
                    <Pressable
                      key={preset.id}
                      style={[
                        styles.trackModeChip,
                        active && styles.trackModeChipActive,
                      ]}
                      onPress={() => {
                        if (difficultyLockActive && snapped < newDifficultyLevel) {
                          showCreditLockAlert();
                          return;
                        }
                        setNewDifficultyLevel(snapped);
                      }}
                    >
                      <Text
                        style={[
                          styles.trackModeChipText,
                          active && styles.trackModeChipTextActive,
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            <View style={styles.difficultyButtonsRow}>
              <Pressable
                style={[
                  styles.difficultyButton,
                  !canDecreaseDifficulty && styles.difficultyButtonDisabled,
                ]}
                disabled={!canDecreaseDifficulty}
                onPressIn={() =>
                  startHoldRepeat(() => handleDifficultyButtonPress(-1))
                }
                onPressOut={stopHoldRepeat}
              >
                <Text
                  style={[
                    styles.difficultyButtonText,
                    !canDecreaseDifficulty && styles.difficultyButtonTextDisabled,
                  ]}
                >
                  -
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.difficultyButton,
                  !canIncreaseDifficulty && styles.difficultyButtonDisabled,
                ]}
                disabled={!canIncreaseDifficulty}
                onPressIn={() =>
                  startHoldRepeat(() => handleDifficultyButtonPress(1))
                }
                onPressOut={stopHoldRepeat}
              >
                <Text
                  style={[
                    styles.difficultyButtonText,
                    !canIncreaseDifficulty && styles.difficultyButtonTextDisabled,
                  ]}
                >
                  +
                </Text>
              </Pressable>
            </View>
                {editingSportId && difficultyLockActive && (
                  <View style={styles.lockNotice}>
                    <Text style={styles.lockNoticeText}>
                      {t("label.creditLockNotice", {
                        date: formatLockExpiryLabel(
                          creditLockExpiresAtValue,
                          language
                        ),
                        min: editingDifficultyMinimum ?? newDifficultyLevel,
                      })}
                    </Text>
                  </View>
                )}
              </View>
            ) : null}
            {newType === "reps" ? (
              <View
                style={styles.weightToggleRow}
                ref={tutorialSportWeightRef}
                collapsable={false}
              >
                <Pressable
                  style={[
                    styles.weightToggleButton,
                    newWeightExercise && styles.weightToggleButtonActive,
                  ]}
                  onPress={() => setNewWeightExercise((prev) => !prev)}
                >
                  <View
                    style={[
                      styles.weightToggleIcon,
                      newWeightExercise && styles.weightToggleIconActive,
                    ]}
                  >
                    {newWeightExercise ? (
                      <Text style={styles.weightToggleIconText}>✓</Text>
                    ) : null}
                  </View>
                  <Text style={styles.weightToggleLabel}>
                    {t("label.weightExercise")}
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.infoButton}
                  onPress={() =>
                    setInfoModalKey((prev) => (prev === "weight" ? null : "weight"))
                  }
                >
                  <Text style={styles.infoButtonText}>?</Text>
                </Pressable>
              </View>
            ) : null}
            {newType === "time" ? (
              <View style={styles.weightToggleRow}>
                <Pressable
                  style={[
                    styles.weightToggleButton,
                    newIncrementalTimeEnabled && styles.weightToggleButtonActive,
                  ]}
                  onPress={() =>
                    setNewIncrementalTimeEnabled((prev) => !prev)
                  }
                >
                  <View
                    style={[
                      styles.weightToggleIcon,
                      newIncrementalTimeEnabled &&
                        styles.weightToggleIconActive,
                    ]}
                  >
                    {newIncrementalTimeEnabled ? (
                      <Text style={styles.weightToggleIconText}>✓</Text>
                    ) : null}
                  </View>
                  <Text style={styles.weightToggleLabel}>
                    {t("label.incrementalTime")}
                  </Text>
                </Pressable>
              </View>
            ) : null}
            {newType === "time" && newIncrementalTimeEnabled ? (
              <View style={[styles.sliderSection, styles.createSportField]}>
                <View style={styles.difficultyHeaderRow}>
                  <Text style={styles.rateLabel}>
                    {t("label.incrementalTimeFactor")}
                  </Text>
                  <Text style={styles.difficultyHeaderValue}>
                    {formatFactorValue(newIncrementalTimeFactor)}
                  </Text>
                </View>
                <View style={styles.difficultyButtonsRow}>
                  <Pressable
                    style={[
                      styles.difficultyButton,
                      !canDecreaseIncrementalTimeFactor &&
                        styles.difficultyButtonDisabled,
                    ]}
                    disabled={!canDecreaseIncrementalTimeFactor}
                    onPressIn={() =>
                      startHoldRepeat(() => adjustIncrementalTimeFactor(-1))
                    }
                    onPressOut={stopHoldRepeat}
                  >
                    <Text
                      style={[
                        styles.difficultyButtonText,
                        !canDecreaseIncrementalTimeFactor &&
                          styles.difficultyButtonTextDisabled,
                      ]}
                    >
                      -
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.difficultyButton,
                      !canIncreaseIncrementalTimeFactor &&
                        styles.difficultyButtonDisabled,
                    ]}
                    disabled={!canIncreaseIncrementalTimeFactor}
                    onPressIn={() =>
                      startHoldRepeat(() => adjustIncrementalTimeFactor(1))
                    }
                    onPressOut={stopHoldRepeat}
                  >
                    <Text
                      style={[
                        styles.difficultyButtonText,
                        !canIncreaseIncrementalTimeFactor &&
                          styles.difficultyButtonTextDisabled,
                      ]}
                    >
                      +
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.helperText}>
                  {t("label.incrementalTimeHint")}
                </Text>
              </View>
            ) : null}
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable style={styles.secondaryButton} onPress={closeSportModal}>
                <Text style={styles.secondaryButtonText}>{t("label.cancel")}</Text>
              </Pressable>
              <Pressable
                style={styles.primaryButton}
                onPress={requestSaveSportModal}
                ref={tutorialSportSaveRef}
                collapsable={false}
              >
                <Text style={styles.primaryButtonText}>{t("label.save")}</Text>
              </Pressable>
            </View>
          </View>
          {tutorialOverlayInModal ? (
            <View style={styles.tutorialPortal} pointerEvents="box-none">
              {renderTutorialOverlay()}
            </View>
          ) : null}
        </View>
      </Modal>
    );
  }
