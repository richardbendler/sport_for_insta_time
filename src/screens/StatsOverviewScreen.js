import {
  DEFAULT_WEEKDAY_LABELS,
  WEEKDAY_LABELS_BY_LANG,
} from "../../locales";
import {
  groupEntriesByWindow,
  screenSecondsForStats,
} from "../core/rewards";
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
  DEFAULT_ICON,
} from "../core/config";
import {
  ChartLines,
} from "../core/components";
import React from "react";

export default function renderStatsOverviewScreen(ctx) {
  const {
    activeSports,
    appTitle,
    chartFilterOptions,
    chartLinesSeries,
    chartSportFilter,
    confirmAction,
    decrementLogGroup,
    deleteLogGroup,
    getSportLabel,
    language,
    logs,
    overallChartYAxisTicks,
    overallDayKey,
    overallLinesChart,
    overallStatsView,
    recentActivityGroups,
    renderMainNav,
    renderTutorialHeaderButton,
    repsShort,
    scrollViewRef,
    setChartSportFilter,
    setOverallDayKey,
    setOverallStatsView,
    setStatsRange,
    sports,
    stats,
    statsRange,
    t,
    tutorialStatsSummaryRef,
  } = ctx;
    const allKeys = Object.values(stats || {}).reduce((acc, sportStats) => {
      Object.keys(sportStats || {}).forEach((key) => acc.add(key));
      return acc;
    }, new Set());
    const weekdayLabels =
      WEEKDAY_LABELS_BY_LANG[language] || DEFAULT_WEEKDAY_LABELS;
    const dayTotals = Object.entries(stats || {}).reduce((acc, [sportId, sportStats]) => {
      const sport = sports.find((entry) => entry.id === sportId);
      if (!sport) {
        return acc;
      }
      Object.entries(sportStats || {}).forEach(([key, dayStats]) => {
        acc[key] = (acc[key] || 0) + screenSecondsForStats(sport, dayStats);
      });
      return acc;
    }, {});
    const rangeKeys =
      statsRange === "month"
        ? []
        : Array.from({ length: statsRange === "week" ? 7 : 1 }, (_, index) => {
            const date = new Date();
            date.setDate(date.getDate() - index);
            return dateKeyFromDate(date);
          });
    const months = getMonthsForCalendar(allKeys);
    if (overallDayKey) {
      const workoutGroups = sports
        .flatMap((sport) => {
          const dayLogs = (logs[sport.id] || {})[overallDayKey] || [];
          const groups = groupEntriesByWindow(dayLogs, sport);
          return groups.map((group, index) => ({
            key: `${sport.id}-${group.startTs}-${index}`,
            sport,
            group,
          }));
        })
        .sort((a, b) => (b.group.startTs || 0) - (a.group.startTs || 0));
      return (
    <SafeAreaView style={styles.container}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
        >
            <View style={styles.headerRow}>
              <View style={styles.subHeaderRow}>
                <Pressable
                  style={styles.backButton}
                  onPress={() => setOverallDayKey(null)}
                >
                  <Text style={styles.backText}>‹ {t("label.back")}</Text>
                </Pressable>
                <Text style={styles.headerTitle}>{t("label.dayDetails")}</Text>
              </View>
              {renderTutorialHeaderButton()}
            </View>
            {renderMainNav("stats")}
            <View style={styles.infoCard}>
              <Text style={styles.sectionTitle}>{formatDateLabel(overallDayKey)}</Text>
              <Text style={styles.cardMeta}>{t("label.overallStats")}</Text>
            </View>
            {workoutGroups.length === 0 ? (
              <Text style={styles.helperText}>{t("label.noEntries")}</Text>
            ) : (
              workoutGroups.map(({ key, sport, group }) => {
                const hasKm = sport.type === "time" && (group.km || 0) > 0;
                const kmSeconds = group.kmSeconds || group.seconds || 0;
                const valueText =
                  sport.type === "reps"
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
                  <View key={key} style={styles.statRow}>
                    <Text style={styles.statLabel}>
                      {sport.icon || DEFAULT_ICON} {getSportLabel(sport)} · {range}
                    </Text>
                    <View style={styles.statRowActions}>
                      <Text style={styles.statValue}>{valueText}</Text>
                      <Pressable
                        style={styles.statMinusButton}
                        onPress={() =>
                          decrementLogGroup(sport, overallDayKey, group)
                        }
                      >
                        <Text style={styles.statMinusText}>-</Text>
                      </Pressable>
                      <Pressable
                        style={styles.statDeleteButton}
                        onPress={() =>
                          confirmAction(t("label.confirmDelete"), () =>
                            deleteLogGroup(
                              sport.id,
                              overallDayKey,
                              group,
                              sport.type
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
          </ScrollView>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView ref={scrollViewRef} contentContainerStyle={styles.scrollContent}>
          <View style={styles.headerRow}>
            <View style={styles.headerTitleBlock}>
              <Text style={styles.title}>{t("menu.stats")}</Text>
            </View>
            {renderTutorialHeaderButton()}
          </View>
          {renderMainNav("stats")}
          <View style={styles.chartToggleRow}>
            <Pressable
              style={[
                styles.chartToggleButton,
                overallStatsView === "chart" && styles.chartToggleButtonActive,
              ]}
              onPress={() => setOverallStatsView("chart")}
            >
              <Text
                style={[
                  styles.chartToggleText,
                  overallStatsView === "chart" && styles.chartToggleTextActive,
                ]}
              >
                {t("label.chart")}
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.chartToggleButton,
                overallStatsView === "calendar" && styles.chartToggleButtonActive,
              ]}
              onPress={() => setOverallStatsView("calendar")}
            >
              <Text
                style={[
                  styles.chartToggleText,
                  overallStatsView === "calendar" && styles.chartToggleTextActive,
                ]}
              >
                {t("label.calendar")}
              </Text>
            </Pressable>
          </View>
          {overallStatsView === "chart" ? (
            <>
              <View ref={tutorialStatsSummaryRef} collapsable={false}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.homeChipRow}
                  style={styles.chipScroll}
                >
                  {chartFilterOptions.map((option) => {
                    const isActive =
                      (option.key === null && chartSportFilter === null) ||
                      option.key === chartSportFilter;
                    return (
                      <Pressable
                        key={`chart-filter-${option.key ?? "all"}`}
                        style={[styles.filterChip, isActive && styles.filterChipActive]}
                        onPress={() => setChartSportFilter(option.key)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            isActive && styles.filterChipTextActive,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
              {chartLinesSeries.length === 0 ? (
                <View style={styles.infoCard}>
                  <Text style={styles.helperText}>{t("label.noChartData")}</Text>
                </View>
              ) : (
                <ChartLines
                  labels={overallLinesChart.labels}
                  series={chartLinesSeries}
                  yAxisTicks={overallChartYAxisTicks}
                />
              )}
            </>
          ) : (
            <>
              <View style={styles.filterRow}>
                {[
                  { key: "today", label: t("label.today") },
                  { key: "week", label: t("label.week") },
                  { key: "month", label: t("label.month") },
                ].map((item) => (
                  <Pressable
                    key={item.key}
                    style={[
                      styles.filterChip,
                      statsRange === item.key && styles.filterChipActive,
                    ]}
                    onPress={() => setStatsRange(item.key)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        statsRange === item.key && styles.filterChipTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {statsRange !== "month" ? (
                <View style={styles.infoCard}>
                  {rangeKeys.map((key) => (
                    <Pressable
                      key={key}
                      style={styles.statRow}
                      onPress={() => setOverallDayKey(key)}
                    >
                      <Text style={styles.statLabel}>{formatDateLabel(key)}</Text>
                      <Text style={styles.statValue}>
                        {formatScreenTime(dayTotals[key] || 0)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                months.map((monthDate) => {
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
                            const totalSeconds = dayTotals[key] || 0;
                            const hasValue = totalSeconds > 0;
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
                                onPress={() => setOverallDayKey(key)}
                              >
                                <Text style={styles.overallWeekday}>
                                  {weekdayLabels[index]}
                                </Text>
                                <Text style={styles.overallDayNumber}>{day.getDate()}</Text>
                                <Text
                                  style={[
                                    styles.overallDayValue,
                                    !hasValue && styles.overallDayValueEmpty,
                                  ]}
                                >
                                  {hasValue ? formatScreenTime(totalSeconds) : "-"}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                    </View>
                  );
                })
              )}
            </>
          )}
          <View style={[styles.infoCard, styles.recentCard]}>
            <Text style={styles.sectionTitle}>{t("label.recentActivity")}</Text>
            {recentActivityGroups.length === 0 ? (
              <Text style={styles.helperText}>{t("label.recentActivityEmpty")}</Text>
            ) : (
              recentActivityGroups.slice(0, 6).map(({ sport, dayKey, groups }) => (
                <View key={`${sport.id}-${dayKey}`} style={styles.recentGroup}>
                  <View style={styles.recentGroupHeader}>
                    <Text style={styles.recentGroupTitle} numberOfLines={1}>
                      {sport.icon || DEFAULT_ICON} {getSportLabel(sport)}
                    </Text>
                    <Text style={styles.recentGroupDate}>{formatDateLabel(dayKey)}</Text>
                  </View>
                  {[...groups].reverse().map((group, index) => {
                    const valueText =
                      sport.type === "reps"
                        ? `${group.reps} ${repsShort}`
                        : formatSeconds(group.seconds);
                    const range =
                      group.startTs === group.endTs
                        ? formatTime(group.startTs)
                        : `${formatTime(group.startTs)}-${formatTime(group.endTs)}`;
                    return (
                      <View key={`${group.startTs}-${index}`} style={styles.statRow}>
                        <Text style={styles.statLabel}>{range}</Text>
                        <Text style={styles.statValue}>{valueText}</Text>
                      </View>
                    );
                  })}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
}
