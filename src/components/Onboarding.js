import React from "react";
import {
  isAndroid,
} from "../../platform";
import {
  ActivityIndicator,
  Image,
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
  COLORS,
} from "../theme";
import {
  STANDARD_SPORT_BY_ID,
  getStandardSportLabel,
} from "../core/sports";

export default function renderOnboardingView(ctx) {
  const {
    ONBOARDING_STARTER_IDS,
    accessibilityMissing,
    appIcons,
    appsLoading,
    finishOnboarding,
    installedApps,
    language,
    loadInstalledApps,
    onboardingSportIds,
    onboardingStep,
    openUsageAccessSettings,
    renderAccessibilityDisclosureModal,
    requestAccessibilityAccess,
    safeAreaInsets,
    setOnboardingSportIds,
    setOnboardingStep,
    settings,
    sortedApps,
    t,
    toggleControlledApp,
    usageAccessMissing,
  } = ctx;

    const steps = isAndroid
      ? ["welcome", "apps", "sports", "permissions"]
      : ["welcome", "sports"];
    const stepIndex = Math.min(onboardingStep, steps.length - 1);
    const step = steps[stepIndex];
    const isLast = stepIndex === steps.length - 1;
    const goNext = () => {
      if (isLast) {
        finishOnboarding();
        return;
      }
      if (steps[stepIndex + 1] === "apps" && installedApps.length === 0) {
        loadInstalledApps();
      }
      setOnboardingStep(stepIndex + 1);
    };
    const controlled = settings.controlledApps || [];
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          contentContainerStyle={[
            styles.onboardingContent,
            { paddingTop: 24 + (safeAreaInsets.top || 0) },
          ]}
        >
          <View style={styles.onboardingDots}>
            {steps.map((key, index) => (
              <View
                key={key}
                style={[
                  styles.onboardingDot,
                  index <= stepIndex && styles.onboardingDotActive,
                ]}
              />
            ))}
          </View>
          <Text style={styles.onboardingStepLabel}>
            {t("label.onboardingStep", {
              current: stepIndex + 1,
              total: steps.length,
            })}
          </Text>
          {step === "welcome" ? (
            <View>
              <Text style={styles.onboardingTitle}>
                {t("label.onboardingWelcomeTitle")}
              </Text>
              <Text style={styles.onboardingBody}>
                {t("label.onboardingWelcomeBody")}
              </Text>
              <View style={styles.onboardingExample}>
                <Text style={styles.onboardingExampleText}>
                  {t("label.onboardingWelcomeExample")}
                </Text>
              </View>
            </View>
          ) : null}
          {step === "apps" ? (
            <View>
              <Text style={styles.onboardingTitle}>
                {t("label.onboardingAppsTitle")}
              </Text>
              <Text style={styles.onboardingBody}>
                {t("label.onboardingAppsBody")}
              </Text>
              {appsLoading && installedApps.length === 0 ? (
                <ActivityIndicator color={COLORS.accent} style={{ marginTop: 20 }} />
              ) : null}
              {sortedApps.slice(0, 40).map((app) => {
                const enabled = controlled.includes(app.packageName);
                return (
                  <Pressable
                    key={app.packageName}
                    style={[styles.appRow, enabled && styles.appRowActive]}
                    onPress={() => toggleControlledApp(app.packageName)}
                  >
                    <View style={styles.appRowMain}>
                      {appIcons[app.packageName] ? (
                        <Image
                          source={{
                            uri: `data:image/png;base64,${appIcons[app.packageName]}`,
                          }}
                          style={styles.appIcon}
                        />
                      ) : (
                        <View style={[styles.appIcon, styles.appIconPlaceholder]}>
                          <Text style={styles.appIconLetter}>
                            {(app.label || "?").slice(0, 1).toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View style={styles.appRowText}>
                        <Text style={styles.appLabel} numberOfLines={1}>
                          {app.label}
                        </Text>
                      </View>
                      <Switch
                        value={enabled}
                        onValueChange={() => toggleControlledApp(app.packageName)}
                        trackColor={{ false: COLORS.line, true: COLORS.accent }}
                        thumbColor={COLORS.text}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {step === "sports" ? (
            <View>
              <Text style={styles.onboardingTitle}>
                {t("label.onboardingSportsTitle")}
              </Text>
              <Text style={styles.onboardingBody}>
                {t("label.onboardingSportsBody")}
              </Text>
              {ONBOARDING_STARTER_IDS.map((standardId) => {
                const entry = STANDARD_SPORT_BY_ID.get(standardId);
                if (!entry) {
                  return null;
                }
                const chosen = onboardingSportIds.includes(standardId);
                return (
                  <Pressable
                    key={standardId}
                    style={[styles.appRow, chosen && styles.appRowActive]}
                    onPress={() =>
                      setOnboardingSportIds((prev) =>
                        prev.includes(standardId)
                          ? prev.filter((id) => id !== standardId)
                          : [...prev, standardId]
                      )
                    }
                  >
                    <View style={styles.appRowMain}>
                      <View style={styles.appRowText}>
                        <Text style={styles.appLabel}>
                          {getStandardSportLabel(entry, language)}
                        </Text>
                        <Text style={styles.appUsageText}>
                          {entry.type === "time"
                            ? t("label.onboardingSportTime")
                            : t("label.onboardingSportReps")}
                        </Text>
                      </View>
                      <Switch
                        value={chosen}
                        onValueChange={() =>
                          setOnboardingSportIds((prev) =>
                            prev.includes(standardId)
                              ? prev.filter((id) => id !== standardId)
                              : [...prev, standardId]
                          )
                        }
                        trackColor={{ false: COLORS.line, true: COLORS.accent }}
                        thumbColor={COLORS.text}
                      />
                    </View>
                  </Pressable>
                );
              })}
              <Text style={styles.onboardingHint}>
                {t("label.onboardingSportsHint")}
              </Text>
            </View>
          ) : null}
          {step === "permissions" ? (
            <View>
              <Text style={styles.onboardingTitle}>
                {t("label.onboardingPermissionsTitle")}
              </Text>
              <Text style={styles.onboardingBody}>
                {t("label.onboardingPermissionsBody")}
              </Text>
              <View style={styles.permissionItem}>
                <Text style={styles.permissionItemTitle}>
                  {accessibilityMissing ? "" : "✓ "}
                  {t("label.accessibilityTitle")}
                </Text>
                <Text style={styles.permissionItemText}>
                  {t("label.accessibilityReason")}
                </Text>
                {accessibilityMissing ? (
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
                ) : null}
              </View>
              <View style={styles.permissionItem}>
                <Text style={styles.permissionItemTitle}>
                  {usageAccessMissing ? "" : "✓ "}
                  {t("label.usageAccessTitle")}
                </Text>
                <Text style={styles.permissionItemText}>
                  {t("label.usageAccessReason")}
                </Text>
                {usageAccessMissing ? (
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
                ) : null}
              </View>
            </View>
          ) : null}
        </ScrollView>
        <View
          style={[
            styles.onboardingFooter,
            { paddingBottom: 16 + (safeAreaInsets.bottom || 0) },
          ]}
        >
          {stepIndex > 0 ? (
            <Pressable
              style={styles.onboardingBack}
              onPress={() => setOnboardingStep(stepIndex - 1)}
            >
              <Text style={styles.onboardingBackText}>{t("label.back")}</Text>
            </Pressable>
          ) : null}
          <Pressable style={[styles.bigPrimaryButton, styles.onboardingNext]} onPress={goNext}>
            <Text style={styles.bigPrimaryButtonText}>
              {isLast ? t("label.onboardingFinish") : t("label.next")}
            </Text>
          </Pressable>
        </View>
        {renderAccessibilityDisclosureModal()}
      </SafeAreaView>
    );
  }
