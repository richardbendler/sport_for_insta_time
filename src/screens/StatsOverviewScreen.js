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
              <View
                style={[
                  styles.headerTitleBlock,
                  { flexDirection: "row", alignItems: "center" },
                ]}
              >
                <Pressable
                  style={styles.backButton}
                  onPress={() => setOverallDayKey(null)}
                >
                  <Text style={styles.backText}>{t("label.back")}</Text>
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
              <View style={styles.titleWrap}>
                <Text style={styles.title}>{appTitle}</Text>
                <View style={styles.titleDecoration} />
              </View>
              <Text style={styles.subtitle}>{t("menu.stats")}</Text>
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
              {chartLinesSeries.length === 0 ? (
                <Text style={styles.helperText}>{t("label.noChartData")}</Text>
              ) : (
                <ChartLines
                  labels={overallLinesChart.labels}
                  series={chartLinesSeries}
                  yAxisTicks={overallChartYAxisTicks}
                />
              )}
            </>
          ) : null}
          {overallStatsView === "calendar" ? (
            <>
              {statsRange !== "month" ? (
                <View style={styles.infoCard}>
                  {rangeKeys.map((key) => (
                    <View key={key} style={styles.statRow}>
                      <Text style={styles.statLabel}>{formatDateLabel(key)}</Text>
                      <Text style={styles.statValue}>
                        {formatScreenTime(dayTotals[key] || 0)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={styles.infoCard}>
                <Text style={styles.sectionTitle}>{t("label.overallStats")}</Text>
              </View>
              {statsRange === "month"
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
                          <View
                            key={`${monthKey}-w${weekIndex}`}
                            style={styles.overallWeekRow}
                          >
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
                                  <Text style={styles.overallDayNumber}>
                                    {day.getDate()}
                                  </Text>
                                  <Text style={styles.overallDayValue}>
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
                : null}
            </>
          ) : null}
          <View style={styles.infoCard} ref={tutorialStatsSummaryRef}>
            <Text style={styles.sectionTitle}>{t("label.statsBySport")}</Text>
            <View style={styles.quickActionsRow}>
              {activeSports.length === 0 ? (
                <Text style={styles.helperText}>{t("label.noSports")}</Text>
              ) : (
                chartFilterOptions.map((option) => {
                  const isActive =
                    (option.key === null && chartSportFilter === null) ||
                    option.key === chartSportFilter;
                  return (
                    <Pressable
                      key={`chart-filter-${option.key ?? "all"}`}
                      style={[
                        styles.quickActionButton,
                        isActive && styles.quickActionButtonActive,
                      ]}
                      onPress={() => setChartSportFilter(option.key)}
                    >
                      <Text
                        style={[
                          styles.quickActionText,
                          isActive && styles.quickActionTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          </View>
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
        </ScrollView>
      </SafeAreaView>
    );
}
