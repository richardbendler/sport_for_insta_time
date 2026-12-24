import {
  buildWeeksForMonth,
  dateKeyFromDate,
  formatDateLabel,
  formatDistanceValue,
  formatKmPerHour,
  formatMonthLabel,
  formatScreenTime,
  formatSeconds,
  formatTime,
  getMonthsForCalendar,
  todayKey,
} from "../core/format";
import {
  DEFAULT_WEEKDAY_LABELS,
  WEEKDAY_LABELS_BY_LANG,
} from "../../locales";
import {
  CHART_SCALE_MODE,
  buildChartYAxisTicks,
  formatChartDayLabel,
  getRecentDayKeys,
  normalizeChartSeries,
  sparseLabels,
  sumSportEntryMetric,
} from "../core/charts";
import {
  groupEntriesByWindow,
  resolveEntryScreenSeconds,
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
  ChartLines,
} from "../core/components";
import React from "react";

export default function renderSportStatsScreen(ctx) {
  const {
    adjustLogsToTarget,
    clearAllStatsForSport,
    confirmAction,
    decrementLogGroup,
    deleteLogGroup,
    editEntryKey,
    editEntryValue,
    getSportAccentColor,
    getSportLabel,
    handleScreenTimeDetailsScroll,
    language,
    logs,
    renderTutorialHeaderButton,
    repsShort,
    screenTimeDetailsScrollRef,
    scrollViewRef,
    setEditEntryKey,
    setEditEntryValue,
    setSportStatsView,
    setStatsDayKey,
    setStatsSportId,
    sportStatsView,
    stats,
    statsDayKey,
    statsEditMode,
    statsSport,
    t,
    updateSpecificDayStat,
  } = ctx;
    const sportStats = stats[statsSport.id] || {};
    const sportKeys = new Set(Object.keys(sportStats || {}));
    const months = getMonthsForCalendar(sportKeys);
    const weekdayLabels =
      WEEKDAY_LABELS_BY_LANG[language] || DEFAULT_WEEKDAY_LABELS;
    const editUnitLabel =
      statsSport.type === "reps" ? repsShort : t("label.timeUnit");
    const sportChartDayKeys = getRecentDayKeys(30);
    const sportChartValues = sportChartDayKeys.map((dayKey) => {
      const entries = (logs[statsSport.id] || {})[dayKey] || [];
      return sumSportEntryMetric(statsSport, entries);
    });
    const sportChartNormalized = normalizeChartSeries(
      sportChartValues,
      CHART_SCALE_MODE.sport
    );
    const sportChartLabels = sparseLabels(sportChartDayKeys.map(formatChartDayLabel));
    const sportChartYAxisTicks = buildChartYAxisTicks(
      Math.max(0, ...sportChartValues),
      CHART_SCALE_MODE.sport,
      (value) => {
        if (statsSport.type === "time") {
          return formatSeconds(Math.round(value));
        }
        if (statsSport.weightExercise) {
          return `${Math.round(value)} kg`;
        }
        return `${Math.round(value)} ${repsShort}`;
      }
    );

    const openEditEntry = (dayKey) => {
      const dayStats = sportStats[dayKey] || { reps: 0, seconds: 0 };
      const currentValue =
        statsSport.type === "reps"
          ? dayStats.reps
          : Math.floor((dayStats.seconds || 0) / 60);
      if (currentValue <= 0) {
        return;
      }
      setEditEntryKey(dayKey);
      setEditEntryValue(String(currentValue));
    };

    const saveEditedEntry = () => {
      if (!editEntryKey) {
        return;
      }
      const dayStats = sportStats[editEntryKey] || { reps: 0, seconds: 0 };
      const currentValue =
        statsSport.type === "reps"
          ? dayStats.reps
          : Math.floor((dayStats.seconds || 0) / 60);
      const parsed = Math.max(0, Number.parseInt(editEntryValue, 10) || 0);
      const nextValue = Math.min(parsed, currentValue);
      if (statsSport.type === "reps") {
        updateSpecificDayStat(statsSport.id, editEntryKey, (current) => ({
          ...current,
          reps: nextValue,
        }));
        adjustLogsToTarget(statsSport, editEntryKey, nextValue);
      } else {
        updateSpecificDayStat(statsSport.id, editEntryKey, (current) => ({
          ...current,
          seconds: nextValue * 60,
        }));
        adjustLogsToTarget(statsSport, editEntryKey, nextValue * 60);
      }
      setEditEntryKey(null);
      setEditEntryValue("");
    };
    if (statsDayKey) {
      const dayLogs = (logs[statsSport.id] || {})[statsDayKey] || [];
      const groups = groupEntriesByWindow(dayLogs, statsSport).sort(
        (a, b) => (b.startTs || 0) - (a.startTs || 0)
      );
      const sortedEntries = [...dayLogs].sort(
        (a, b) => (b.ts || 0) - (a.ts || 0)
      );
      return (
        <SafeAreaView style={styles.container}>
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.headerRow}>
              <View
                style={[
                  styles.headerTitleBlock,
                  { flexDirection: "row", alignItems: "center" },
                ]}
              >
                <Pressable
                  style={styles.backButton}
                  onPress={() => setStatsDayKey(null)}
                >
                  <Text style={styles.backText}>{t("label.back")}</Text>
                </Pressable>
                <Text style={styles.headerTitle}>{t("label.dayDetails")}</Text>
              </View>
              {renderTutorialHeaderButton()}
            </View>
            <View style={styles.infoCard}>
              <Text style={styles.sectionTitle}>{formatDateLabel(statsDayKey)}</Text>
              <Text style={styles.cardMeta}>{getSportLabel(statsSport)}</Text>
            </View>
            {groups.length === 0 ? (
              <Text style={styles.helperText}>{t("label.noEntries")}</Text>
            ) : (
              groups.map((group, index) => {
                const hasKm =
                  statsSport.type === "time" && (group.km || 0) > 0;
                const kmSeconds = group.kmSeconds || group.seconds || 0;
                const valueText =
                  statsSport.type === "reps"
                    ? `${group.reps} ${repsShort}`
                    : hasKm
                    ? `${formatSeconds(group.seconds)} · ${formatDistanceValue(
                        group.km
                      )} ${t("label.kmUnit")} · ${formatKmPerHour(
                        group.km,
                        kmSeconds
                      )} ${t("label.kmhUnit")}`
                    : formatSeconds(group.seconds);
                const range =
                  group.startTs === group.endTs
                    ? formatTime(group.startTs)
                    : `${formatTime(group.startTs)}-${formatTime(group.endTs)}`;
                return (
                  <View key={`${group.startTs}-${index}`} style={styles.statRow}>
                    <Text style={styles.statLabel}>{range}</Text>
                    <View style={styles.statRowActions}>
                      <Text style={styles.statValue}>{valueText}</Text>
                      <Pressable
                        style={styles.statMinusButton}
                        onPress={() =>
                          decrementLogGroup(statsSport, statsDayKey, group)
                        }
                      >
                        <Text style={styles.statMinusText}>-</Text>
                      </Pressable>
                      <Pressable
                        style={styles.statDeleteButton}
                        onPress={() =>
                          confirmAction(t("label.confirmDelete"), () =>
                            deleteLogGroup(
                              statsSport.id,
                              statsDayKey,
                              group,
                              statsSport.type
                            )
                          )
                        }
                      >
                        <Text style={styles.statDeleteText}>{t("label.delete")}</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
            {sortedEntries.length > 0 ? (
              <View style={styles.breakdownSection}>
                <Text style={styles.sectionTitle}>{t("label.breakdown")}</Text>
                {sortedEntries.map((entry) => {
                  const hasKm = statsSport.type === "time" && (entry.km || 0) > 0;
                  const baseValue =
                    statsSport.type === "reps"
                      ? `${entry.reps || 0} ${repsShort}`
                      : hasKm
                      ? `${formatSeconds(entry.seconds || 0)} · ${formatDistanceValue(
                          entry.km || 0
                        )} ${t("label.kmUnit")} · ${formatKmPerHour(
                          entry.km || 0,
                          entry.seconds || 0
                        )} ${t("label.kmhUnit")}`
                      : formatSeconds(entry.seconds || 0);
                  const earnedSeconds = resolveEntryScreenSeconds(statsSport, entry);
                  return (
                    <View key={entry.id} style={styles.statRow}>
                      <Text style={styles.statLabel}>
                        {formatTime(entry.ts)} · {baseValue}
                      </Text>
                      <Text style={styles.statValue}>
                        +{formatScreenTime(earnedSeconds)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          ref={(node) => {
            scrollViewRef.current = node;
            screenTimeDetailsScrollRef.current = node;
          }}
          contentContainerStyle={styles.scrollContent}
          onScroll={handleScreenTimeDetailsScroll}
          scrollEventThrottle={16}
        >
          <View style={styles.headerRow}>
            <Pressable
              style={styles.backButton}
              onPress={() => setStatsSportId(null)}
            >
              <Text style={styles.backText}>{t("label.back")}</Text>
            </Pressable>
            <Text style={styles.headerTitle}>{t("menu.stats")}</Text>
          </View>
          <View style={styles.statsActionsRow}>
            <Pressable
              style={styles.statsActionButtonDanger}
              onPress={() =>
                confirmAction(t("label.confirmDeleteAll"), () =>
                  clearAllStatsForSport(statsSport.id)
                )
              }
            >
              <Text style={styles.deleteAllText}>{t("label.deleteAllEntries")}</Text>
            </Pressable>
          </View>
          <View style={styles.chartToggleRow}>
            <Pressable
              style={[
                styles.chartToggleButton,
                sportStatsView === "calendar" && styles.chartToggleButtonActive,
              ]}
              onPress={() => setSportStatsView("calendar")}
            >
              <Text
                style={[
                  styles.chartToggleText,
                  sportStatsView === "calendar" && styles.chartToggleTextActive,
                ]}
              >
                {t("label.calendar")}
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.chartToggleButton,
                sportStatsView === "chart" && styles.chartToggleButtonActive,
              ]}
              onPress={() => setSportStatsView("chart")}
            >
              <Text
                style={[
                  styles.chartToggleText,
                  sportStatsView === "chart" && styles.chartToggleTextActive,
                ]}
              >
                {t("label.chart")}
              </Text>
            </Pressable>
          </View>
          {sportStatsView === "chart" ? (
            <>
              <Text style={styles.sectionTitle}>{t("label.chart")}</Text>
              {sportChartValues.every((value) => value <= 0) ? (
                <Text style={styles.helperText}>{t("label.noChartData")}</Text>
              ) : (
                <ChartLines
                  labels={sportChartLabels}
                  series={[
                    {
                      sportId: statsSport.id,
                      label: getSportLabel(statsSport),
                      color: getSportAccentColor(statsSport.id),
                      normalized: sportChartNormalized,
                    },
                  ]}
                  yAxisTicks={sportChartYAxisTicks}
                />
              )}
            </>
          ) : null}
          {sportStatsView === "calendar"
            ? months.map((monthDate) => {
                const monthKey = `${monthDate.getFullYear()}-${String(
                  monthDate.getMonth() + 1
                ).padStart(2, "0")}`;
                const weeks = buildWeeksForMonth(monthDate);
                return (
                  <View key={monthKey} style={styles.overallMonth}>
                    <Text style={styles.calendarMonthTitle}>
                      {formatMonthLabel(monthDate, language)}
                    </Text>
                    {weeks.map((weekDays, weekIndex) => (
                      <View key={`${monthKey}-w${weekIndex}`} style={styles.overallWeekRow}>
                        {weekDays.map((day, index) => {
                          const key = dateKeyFromDate(day);
                          const dayStats = sportStats[key] || { reps: 0, seconds: 0 };
                          const hasValue =
                            statsSport.type === "reps"
                              ? dayStats.reps > 0
                              : (dayStats.seconds || 0) > 0;
                          const displayValue = hasValue
                            ? statsSport.type === "reps"
                              ? `${dayStats.reps}`
                              : formatSeconds(dayStats.seconds || 0)
                            : "-";
                          const inMonth = day.getMonth() === monthDate.getMonth();
                          const isToday = key === todayKey();
                          return (
                            <Pressable
                              key={key}
                              style={[
                                styles.overallDayCell,
                                !inMonth && styles.overallDayCellOut,
                                isToday && styles.overallDayCellToday,
                              ]}
                              onPress={() => {
                                if (statsEditMode) {
                                  if (hasValue) {
                                    openEditEntry(key);
                                  }
                                  return;
                                }
                                if (!statsEditMode) {
                                  setStatsDayKey(key);
                                }
                              }}
                            >
                              <Text style={styles.overallWeekday}>
                                {weekdayLabels[index]}
                              </Text>
                              <Text style={styles.overallDayNumber}>{day.getDate()}</Text>
                              <Text style={styles.overallDayValue}>{displayValue}</Text>
                              {statsEditMode && hasValue ? (
                                <View
                                  style={styles.calendarEditOverlay}
                                  pointerEvents="none"
                                >
                                  <Text style={styles.calendarEditMinus}>-</Text>
                                </View>
                              ) : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                );
              })
            : null}
          <View style={styles.infoCard}>
            <Text style={styles.sectionTitle}>{getSportLabel(statsSport)}</Text>
          </View>
        </ScrollView>
        {editEntryKey ? (
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{t("label.editEntry")}</Text>
              <Text style={styles.modalSubtitle}>{formatDateLabel(editEntryKey)}</Text>
              <TextInput
                style={styles.input}
                value={editEntryValue}
                onChangeText={setEditEntryValue}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor="#7a7a7a"
              />
              <Text style={styles.modalUnit}>{editUnitLabel}</Text>
              <Text style={styles.helperText}>{t("label.editHint")}</Text>
              <View style={styles.modalActions}>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={() => {
                    setEditEntryKey(null);
                    setEditEntryValue("");
                  }}
                >
                  <Text style={styles.secondaryButtonText}>{t("label.cancel")}</Text>
                </Pressable>
                <Pressable style={styles.primaryButton} onPress={saveEditedEntry}>
                  <Text style={styles.primaryButtonText}>{t("label.save")}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    );
}
