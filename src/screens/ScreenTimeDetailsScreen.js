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
  formatDateLabel,
  formatScreenTime,
  formatSeconds,
  formatTime,
  formatWeightValue,
} from "../core/format";
import {
  isAndroid,
} from "../../platform";
import React from "react";

export default function renderScreenTimeDetailsScreen(ctx) {
  const {
    appTitle,
    carryoverEntriesTotalSeconds,
    carryoverScreenTimeEntries,
    currentScreenTimeEntries,
    earnedBySportList,
    halvingCounter,
    openHome,
    remainingSportStatuses,
    remainingTodaySeconds,
    renderMainNav,
    renderTutorialHeaderButton,
    rollingEarnedSeconds,
    rollingUsedSeconds24h,
    scrollViewRef,
    t,
    totalRemainingSeconds,
    usageByAppList,
    usageState,
  } = ctx;
    const statusLabelMap = {
      full: t("label.remainingStatusFull"),
      partial: t("label.remainingStatusPartial"),
      empty: t("label.remainingStatusEmpty"),
    };
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.headerRow}>
            <View style={styles.workoutHeaderLeft}>
              <Pressable style={styles.backButton} onPress={openHome}>
                <Text style={styles.backText}>{t("label.back")}</Text>
              </Pressable>
              <View style={styles.headerTitleBlock}>
                <View style={styles.titleWrap}>
                  <Text style={styles.title}>{appTitle}</Text>
                  <View style={styles.titleDecoration} />
                </View>
                <Text style={styles.subtitle}>
                  {t("label.screenTimeDetailsTitle")}
                </Text>
              </View>
            </View>
            {renderTutorialHeaderButton()}
          </View>
          {renderMainNav("home")}
          <Text style={styles.sectionTitle}>{t("label.breakdownSummary")}</Text>
          <View style={styles.infoCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.screenTime")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(rollingEarnedSeconds)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.used")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(rollingUsedSeconds24h)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.remainingToday")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(remainingTodaySeconds)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.carryover")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(usageState.carryoverSeconds || 0)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.remainingTotal")}</Text>
              <Text style={[styles.detailValue, styles.detailValueStrong]}>
                {formatScreenTime(totalRemainingSeconds)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.halvingCounter")}</Text>
              <Text style={styles.detailValue}>{halvingCounter}</Text>
            </View>
          </View>
          <Text style={styles.sectionTitle}>
            {t("label.screenTimeEntriesCurrent")}
          </Text>
          <View style={styles.infoCard}>
            {currentScreenTimeEntries.length === 0 ? (
              <Text style={styles.helperText}>
                {t("label.noScreenTimeEntriesCurrent")}
              </Text>
            ) : (
              currentScreenTimeEntries.map((entry) => (
                <View key={entry.key} style={styles.detailEntryRow}>
                  <View style={styles.detailEntryLeft}>
                    <Text style={styles.detailListIcon}>{entry.icon}</Text>
                    <View>
                      <Text style={styles.detailListLabel}>{entry.label}</Text>
                      <Text style={styles.detailEntryMeta}>
                        {formatDateLabel(entry.dayKey)} ·{" "}
                        {formatTime(entry.createdAt || Date.now())}
                      </Text>
                      {entry.reps > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.reps")}: {entry.reps}
                        </Text>
                      ) : null}
                      {entry.weight > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.weightEntryWeight")}:{" "}
                          {formatWeightValue(entry.weight)}
                        </Text>
                      ) : null}
                      {entry.seconds > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.timeUnit")}: {formatSeconds(entry.seconds)}
                        </Text>
                      ) : null}
                      {entry.decayCount > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.halvings")}: {entry.decayCount}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.detailEntryRight}>
                    <Text style={styles.detailEntryValue}>
                      {formatScreenTime(entry.originalSeconds)}
                    </Text>
                    <Text style={styles.detailEntrySubValue}>
                      {t("label.screenTime")}
                    </Text>
                    <Text style={styles.detailEntrySubValue}>
                      {t("label.remaining")}:{" "}
                      {formatScreenTime(entry.remainingSeconds)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
          <Text style={styles.sectionTitle}>
            {t("label.screenTimeEntriesCarryover")}
          </Text>
          <View style={styles.infoCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("label.carryover")}</Text>
              <Text style={styles.detailValue}>
                {formatScreenTime(carryoverEntriesTotalSeconds)}
              </Text>
            </View>
            <Text style={styles.helperText}>
              {t("label.carryoverEntriesHint")}
            </Text>
            {carryoverScreenTimeEntries.length === 0 ? (
              <Text style={styles.helperText}>
                {t("label.noScreenTimeEntriesCarryover")}
              </Text>
            ) : (
              carryoverScreenTimeEntries.map((entry) => (
                <View key={entry.key} style={styles.detailEntryRow}>
                  <View style={styles.detailEntryLeft}>
                    <Text style={styles.detailListIcon}>{entry.icon}</Text>
                    <View>
                      <Text style={styles.detailListLabel}>{entry.label}</Text>
                      <Text style={styles.detailEntryMeta}>
                        {formatDateLabel(entry.dayKey)} ·{" "}
                        {formatTime(entry.createdAt || Date.now())}
                      </Text>
                      {entry.reps > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.reps")}: {entry.reps}
                        </Text>
                      ) : null}
                      {entry.weight > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.weightEntryWeight")}:{" "}
                          {formatWeightValue(entry.weight)}
                        </Text>
                      ) : null}
                      {entry.seconds > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.timeUnit")}: {formatSeconds(entry.seconds)}
                        </Text>
                      ) : null}
                      {entry.decayCount > 0 ? (
                        <Text style={styles.detailEntryMeta}>
                          {t("label.halvings")}: {entry.decayCount}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.detailEntryRight}>
                    <Text style={styles.detailEntryValue}>
                      {formatScreenTime(entry.originalSeconds)}
                    </Text>
                    <Text style={styles.detailEntrySubValue}>
                      {t("label.screenTime")}
                    </Text>
                    <Text style={styles.detailEntrySubValue}>
                      {t("label.remaining")}:{" "}
                      {formatScreenTime(entry.remainingSeconds)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
          <Text style={styles.sectionTitle}>{t("label.earnedBySport")}</Text>
          <View style={styles.infoCard}>
            {earnedBySportList.length === 0 ? (
              <Text style={styles.helperText}>
                {t("label.noEarnedBySport")}
              </Text>
            ) : (
              earnedBySportList.map((entry) => (
                <View key={entry.sportId} style={styles.detailListItem}>
                  <View style={styles.detailListLeft}>
                    <Text style={styles.detailListIcon}>{entry.icon}</Text>
                    <Text style={styles.detailListLabel}>{entry.label}</Text>
                  </View>
                  <Text style={styles.detailListValue}>
                    {formatScreenTime(entry.totalSeconds)}
                  </Text>
                </View>
              ))
            )}
          </View>
          <Text style={styles.sectionTitle}>
            {t("label.remainingBySport")}
          </Text>
          <View style={styles.infoCard}>
            {remainingSportStatuses.length === 0 ? (
              <Text style={styles.helperText}>
                {t("label.noRemainingBySport")}
              </Text>
            ) : (
              remainingSportStatuses.map((entry) => (
                <View key={entry.sportId} style={styles.detailListItem}>
                  <View style={styles.detailListLeft}>
                    <Text style={styles.detailListIcon}>{entry.icon}</Text>
                    <View>
                      <Text style={styles.detailListLabel}>{entry.label}</Text>
                      <View
                        style={[
                          styles.detailListStatusBadge,
                          entry.status === "full" && styles.detailListStatusFull,
                          entry.status === "partial" &&
                            styles.detailListStatusPartial,
                          entry.status === "empty" && styles.detailListStatusEmpty,
                        ]}
                      >
                        <Text style={styles.detailListStatusText}>
                          {statusLabelMap[entry.status]}
                        </Text>
                      </View>
                      {entry.status === "partial" ? (
                        <Text style={styles.detailListMeta}>
                          {t("label.screenTime")}:{" "}
                          {formatScreenTime(entry.originalSeconds)} ·{" "}
                          {t("label.used")}: {formatScreenTime(entry.usedSeconds)} ·{" "}
                          {t("label.remaining")}:{" "}
                          {formatScreenTime(entry.remainingSeconds)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <Text style={styles.detailListValue}>
                    {formatScreenTime(entry.remainingSeconds)}
                  </Text>
                </View>
              ))
            )}
          </View>
          {/* iOS does not report per-app usage */}
          {isAndroid ? (
            <>
            <Text style={styles.sectionTitle}>{t("label.usageBreakdown")}</Text>
            <View style={styles.infoCard}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>{t("label.used")}</Text>
                <Text style={styles.detailValue}>
                  {formatScreenTime(rollingUsedSeconds24h)}
                </Text>
              </View>
              {usageByAppList.length === 0 ? (
                <Text style={styles.helperText}>{t("label.noUsageData")}</Text>
              ) : (
                usageByAppList.map((entry) => (
                  <View key={entry.key} style={styles.detailListItem}>
                    <Text style={styles.detailListLabel}>{entry.label}</Text>
                    <Text style={styles.detailListValue}>
                      {formatScreenTime(entry.seconds)}
                    </Text>
                  </View>
                ))
              )}
            </View>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    );
}
